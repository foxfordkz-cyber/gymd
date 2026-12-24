// The conversation with the helper: one question goes in, the answer comes back while Claude writes it. Claude
// looks into the diary through the tools of chatTools.js, code counts and Claude only talks. Nothing of the
// conversation is stored here: the phone keeps it and sends the last turns with every question.
import Anthropic from '@anthropic-ai/sdk'
import { dayNames, weekday } from '../src/schedule.js'
import { careOf, needsCare, plain } from '../src/askedAbout.js'
import { shift } from '../src/day.js'
import { young } from '../src/norms.js'
import { MODEL, connect, jpeg, refusalOf, reserve } from './ai.js'
import { SYSTEM } from './chatRules.js'
import { Answer } from './chatStream.js'
import { TOOLS, isOffer, reader, run } from './chatTools.js'
import { Known } from './numbers.js'
import { spend, withinDay } from './spend.js'
import { UserError, dateKey, readBody, requireValue, text } from './shared.js'
import { currentDay, safeAccountGoals } from './weight.js'

// Questions, not requests: one question is up to ROUNDS requests, `withinDay` watches what they cost.
export const CAPS = { perMinute: 8, allMinute: 24, perDay: 60, allMonth: 2000 }
const ROUNDS = 4
// A new week of trainings is the longest thing that Claude writes, thinking counts as well.
const MAX_TOKENS = 6000
export const TURNS = 8
// The phone gives an answer up after 20 quiet seconds. A new week of trainings takes Claude longer to write, and
// it may think without a word. After a minute and a half the silence is real.
const BEAT = 5000
const BEATS = 18
const PAUSE = 800

// What most questions of a kind need is read before Claude is asked. It saves a whole round on the way to the
// first word. Only an unmistakable word counts, everything else is up to Claude and its tools.
const LOOK = [
  [
    'weight',
    {},
    /вес(?:а|у|ом|е)?(?![а-я])|вешу|похуде|(?:^| )худе|кг(?![а-я])|килограмм|салма[кг]|арыкта/,
  ],
  [
    'habits',
    { kind: 'sleep' },
    /(?:^| )(?:сон(?:а|н[а-я]+)?(?![а-я])|сна(?![а-я])|спать|сплю|спал|высып|уйку|уйыкта)/,
  ],
  ['habits', { kind: 'water' }, /(?:^| )(?:вод[аыуе]|попить)(?![а-я])|(?:^| )су(?:ды)? ишт/],
  ['habits', { kind: 'steps' }, /(?:^| )(?:шаг(?:а|и|ов)?(?![а-я])|кадам)|сколько.* прошла?(?![а-я])/],
  [
    'money',
    {},
    /тенге|₸|(?:^| )тг(?![а-я])|деньг|потрати|бюджет|дешев|дорого(?![а-я])|арзан|кымбат|акша/,
  ],
  [
    'plan',
    {},
    /трен(?!д)|упражнен|подход(?:а|ы|ов)?(?![а-я])|повтор(?:ы|ов|ени)|(?:^| )зал(?:а|е|у)?(?![а-я])|кардио|отжим|подтяг|присед|жатты/,
  ],
  ['week', {}, /недел|вчера|кеше|апта/],
  [
    'day',
    {},
    /сколько.*(?:осталось|можно)|съел|бел(?:ок|к)|калори|ккал|ужин|(?<!п)обед|завтрак|акуыз|кешк|тускі|канша калды/,
  ],
]
// A joke about the gym or a sentence to translate is no question to the diary.
const PLAY =
  /анекдот|шутк|пошути|придумай|сочини|стих|перев[её]д[иу]|по-английски|фильм|сериал|песн|что такое|калжын|аудар/
export function firstLook(question, talk = []) {
  const said = plain(question)
  if (PLAY.test(said)) return []
  // «А завтра?» belongs to what was said before.
  if (needsCare(said) || (talk.length && said.length < 16)) return []
  return LOOK.filter(([, , words]) => words.test(said))
    .slice(0, 2)
    .map(([name, input]) => ({ name, input }))
}

// Claude was too busy to begin, or it wrote the input of a tool that is no JSON. It has not said a word yet, so
// the same request goes once more. A lost connection does not: Claude may have answered and counted it.
const passing = (error) =>
  error instanceof Anthropic.APIError
    ? error.status === 529 || ['overloaded_error', 'api_error'].includes(error.type)
    : error.cause instanceof SyntaxError

const line = (value) => `data: ${JSON.stringify(value)}\n\n`

export async function handleChat(request, env, session, apiKey, ctx) {
  const db = env.DB
  const { user } = session
  const body = await readBody(request, 1_400_000)
  const question = text(body.text, 600, false)
  const image = body.image ? jpeg(body.image) : null
  requireValue(question || image, 'Напиши вопрос.')
  const today = dateKey(body.date)
  // The phone may already live in the next day, but not in another week.
  requireValue(
    Math.abs(Date.parse(today) - Date.parse(currentDay())) <= 86400000,
    'Проверь дату на телефоне.',
  )
  const { hour } = body
  requireValue(Number.isInteger(hour) && hour >= 0 && hour < 24, 'Проверь время на телефоне.')
  requireValue(
    body.talk === undefined || (Array.isArray(body.talk) && body.talk.length <= TURNS),
    'Разговор слишком длинный.',
  )
  const talk = (body.talk ?? []).map((turn) => ({ me: text(turn?.me, 600), it: text(turn?.it, 1200) }))
  const earlier = text(body.earlier, 1500, false)
  const kazakh = body.lang === 'kk'

  const goals = await safeAccountGoals(db, user.id, session.goals)
  requireValue(
    !young(goals.about, Number(today.slice(0, 4))),
    'До 18 лет на вопросы отвечает сам сайт, без Claude. Готовые вопросы работают.',
    403,
  )
  const key = await apiKey()
  requireValue(key, 'Claude пока не подключён. Готовые вопросы и «можно ещё» работают и без него.', 503)
  // A database from before this table still answers, only without the sum.
  await withinDay(db, user.id).catch((error) => {
    if (error instanceof UserError) throw error
  })
  await reserve(db, user.id, CAPS, 'chat:')

  const stop = new AbortController()
  const pipe = new TransformStream()
  const writer = pipe.writable.getWriter()
  const encoder = new TextEncoder()
  // The page was closed: the request to Claude ends as well, nobody pays for words that nobody reads.
  let gone = false
  const send = (value) => {
    if (!gone)
      writer.write(encoder.encode(line(value))).catch(() => {
        gone = true
        stop.abort()
      })
  }
  const diary = { ...reader(db, user.id, { goals, today }), hour }
  const usages = []
  let beats = 0
  const beat = setInterval(() => (++beats > BEATS ? clearInterval(beat) : send({ wait: true })), BEAT)
  const work = converse({
    key,
    diary,
    question,
    image,
    talk,
    earlier,
    kazakh,
    send,
    usages,
    signal: stop.signal,
  })
    .catch((error) => {
      const known = refusalOf(error)
      // Never expose prompts, raw upstream errors or lines of the diary.
      send({ error: known instanceof UserError ? known.message : 'Ответ не дошёл. Спроси ещё раз.' })
    })
    .finally(() => clearInterval(beat))
    .then(() => spend(db, user.id, MODEL, usages).catch(() => {}))
    .finally(() => writer.close().catch(() => {}))
  ctx?.waitUntil?.(work)
  return new Response(pipe.readable, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' },
  })
}

async function converse({ key, diary, question, image, talk, earlier, kazakh, send, usages, signal }) {
  send({ open: true })
  const { today, hour } = diary
  const known = new Known().add(question, true).add(earlier, true).add(`${today} ${hour}`)
  for (const { me, it } of talk) known.add(me, true).add(it, true)
  // A question about vomiting, starving or hating oneself: no diary, no card and no number, also in what follows.
  const careful = [question, ...talk.map(({ me }) => me)].some((said) => careOf(said) === 'eating')
  let card = null,
    offered = false
  const answer = new Answer({
    known,
    send,
    question,
    // The card of a food says yes or how much by itself.
    headless: () => card?.kind === 'eat',
    offered: () => offered,
    careful,
  })
  const show = (next, offer) => {
    if (!next) return
    card = next
    offered ||= offer
    send({ card })
  }
  const look = async (name, input) => {
    const result = await run(name, input, diary)
    known.add(result.text)
    return result
  }

  const first = image || careful ? [] : firstLook(question, talk)
  const seen = await Promise.all(first.map(({ name, input }) => look(name, input)))
  // One clear subject: its picture is on the screen before Claude has said a word.
  if (seen.length === 1) show(seen[0].card, false)

  const messages = talk.flatMap(({ me, it }) => [
    { role: 'user', content: me },
    { role: 'assistant', content: it },
  ])
  if (earlier && messages.length)
    messages[0].content = `Раньше в разговоре:\n${earlier}\n\n${messages[0].content}`
  messages.push({
    role: 'user',
    content: [
      ...(image ? [image] : []),
      {
        type: 'text',
        text: [
          `Сегодня ${today}, ${dayNames[weekday(today)].toLowerCase()}, ${hour} ч, вчера ${shift(today, -1)}. Язык ответа: ${kazakh ? 'казахский' : 'русский'}.`,
          ...seen.map((result, i) => `Из дневника (${first[i].name}):\n${result.text}`),
          `Вопрос человека:\n${question || 'Это можно?'}`,
        ].join('\n\n'),
      },
    ],
  })

  const client = connect(key)
  let again = true
  for (let round = 1; ; round++) {
    const stream = client.messages.stream(
      {
        model: MODEL,
        max_tokens: MAX_TOKENS,
        // The tools and the instructions are the same for everybody and stay in the cache. The second mark moves
        // with the conversation, so the next round reads what this one has written.
        system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }],
        cache_control: { type: 'ephemeral' },
        tools: TOOLS,
        tool_choice: { type: round < ROUNDS && !careful ? 'auto' : 'none' },
        output_config: { effort: 'low' },
        messages,
      },
      { signal },
    )
    stream.on('streamEvent', (event) => {
      if (event.type === 'content_block_start' && event.content_block.type === 'tool_use')
        send({ look: event.content_block.name })
    })
    let said = false
    stream.on('text', (delta) => {
      said = true
      answer.push(delta)
    })
    let message
    try {
      message = await stream.finalMessage()
    } catch (error) {
      if (!again || said || signal.aborted || !passing(error)) throw error
      again = false
      round--
      await new Promise((done) => setTimeout(done, PAUSE))
      continue
    } finally {
      usages.push(message?.usage ?? stream.currentMessage?.usage)
    }
    const { stop_reason: why } = message
    if (why === 'refusal') {
      // It may come in the middle of a sentence, and what stands before it is no answer.
      answer.forget()
      send({ head: 'На это ответить не могу.' })
      return send({ done: true })
    }
    if (why !== 'tool_use' || round >= ROUNDS) {
      const full = why === 'max_tokens'
      if (!answer.end(full) && !card)
        send({
          head: full
            ? 'Ответ вышел слишком длинным. Спроси по частям.'
            : answer.dropped
              ? 'Точного ответа в дневнике нет.'
              : 'Ответ не получился. Спроси иначе.',
        })
      return send({ done: true })
    }
    answer.forget()
    messages.push({ role: 'assistant', content: message.content })
    const calls = message.content.filter((block) => block.type === 'tool_use')
    const results = await Promise.all(
      calls.map(async ({ id, name, input }) => {
        const result = await look(name, input)
        return { id, name, ...result }
      }),
    )
    // One picture for one answer: an offer wins, then the first thing that was looked at.
    const shown = results.find((r) => r.card && isOffer(r.name)) ?? results.find((r) => r.card)
    if (shown && !(offered && !isOffer(shown.name))) show(shown.card, isOffer(shown.name))
    messages.push({
      role: 'user',
      content: results.map(({ id, text: content, failed }) => ({
        type: 'tool_result',
        tool_use_id: id,
        content,
        ...(failed && { is_error: true }),
      })),
    })
  }
}
