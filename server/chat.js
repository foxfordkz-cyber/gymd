// The conversation with the helper: one question goes in, the answer comes back while Claude writes it. Claude
// looks into the diary through the tools of chatTools.js, code counts and Claude only talks. Nothing of the
// conversation is stored here: the phone keeps it and sends the last turns with every question.
import Anthropic from '@anthropic-ai/sdk'
import { dayNames, weekday } from '../src/schedule.js'
import { careOf, dangerOf, needsCare, noDeficit, plain } from '../src/askedAbout.js'
import { kindWords } from '../src/alone.js'
import { shift } from '../src/day.js'
import { young } from '../src/norms.js'
import { MODEL, connect, jpeg, refusalOf, reserve } from './ai.js'
import { SYSTEM } from './chatRules.js'
import { Answer } from './chatStream.js'
import { INSTEAD, NOT_SHOWN, TOOLS, isOffer, reader, run } from './chatTools.js'
import { inWeek } from './courseWeek.js'
import { Known } from './numbers.js'
import { purse } from './spend.js'
import { UserError, dateKey, readBody, requireValue, text } from './shared.js'
import { currentDay, safeAccountGoals } from './weight.js'

// Questions, not requests: one question is up to ROUNDS requests, the purse of spend.js watches what they cost.
export const CAPS = { perMinute: 8, allMinute: 24, perDay: 60, allMonth: 2000 }
const ROUNDS = 4
// A new week of trainings is the longest thing that Claude writes, thinking counts as well.
const MAX_TOKENS = 6000
// When the money of the day is nearly gone, a short answer is still possible.
const SHORT = 1500
// A token is at least two characters of Russian, usually more. The picture of a phone has fewer than 5000.
const tokensOf = (value) => Math.ceil(value.length / 2)
const RULES = tokensOf(SYSTEM + JSON.stringify(TOOLS))
const PICTURE = 5000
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
  // Who is pregnant or under 18 does not get a card with the weight as an answer. A pregnant friend has no diary.
  if (
    needsCare(said) ||
    noDeficit(question) ||
    /беремен|екикабат/.test(said) ||
    (talk.length && said.length < 16)
  )
    return []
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

// An answer that broke off costs what had come by then. The last count of Claude comes only at its end.
function unfinished(usage, received, error, input) {
  if (usage) return { ...usage, output_tokens: Math.max(usage.output_tokens ?? 0, tokensOf(received)) }
  // Refused before the first word: nothing to pay. A connection that was lost may still be paid for.
  return error.status || passing(error) ? null : { cache_creation_input_tokens: input }
}

const line = (value) => `data: ${JSON.stringify(value)}\n\n`
const STREAM = { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no' }

export async function handleChat(request, env, session, apiKey, ctx) {
  const db = env.DB
  const { user } = session
  const body = await readBody(request, 1_400_000)
  const question = text(body.text, 600, false)
  const image = body.image ? jpeg(body.image) : null
  requireValue(question || image, 'Напиши вопрос.')
  // Danger to life: the words of the site, at once. The page does the same, this is for whoever asks without it.
  const danger = dangerOf(question)
  if (danger) {
    const { head, text: lines } = kindWords(danger)
    const answer = [
      { care: danger },
      { head },
      ...lines.map((words) => ({ text: words })),
      { done: true },
    ]
    return new Response(answer.map(line).join(''), { headers: STREAM })
  }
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
  const money = purse(db, user.id, MODEL)
  // Without the table nobody would know what the talk costs, so then there is no talk.
  await money
    .book(RULES + tokensOf(JSON.stringify(talk) + earlier + question), [MAX_TOKENS, SHORT])
    .catch((error) => {
      if (error instanceof UserError) throw error
      throw new UserError(
        'Claude пока отключён: администратору нужно обновить базу. Готовые вопросы работают и без него.',
        503,
      )
    })
  let planned
  try {
    await reserve(db, user.id, CAPS, 'chat:')
    planned = await inWeek({ ...reader(db, user.id, { goals, today }), hour })
  } catch (error) {
    await money.close()
    throw error
  }

  const stop = new AbortController()
  const pipe = new TransformStream()
  const writer = pipe.writable.getWriter()
  const encoder = new TextEncoder()
  // The page was closed: the request to Claude ends as well, nobody pays for words that nobody reads.
  let gone = false
  const leave = () => {
    gone = true
    stop.abort()
  }
  writer.closed.catch(leave)
  const send = (value) => {
    if (!gone) writer.write(encoder.encode(line(value))).catch(leave)
  }
  // What was said in the whole talk, also in the turns that only the phone still has in full.
  const care = Array.isArray(body.care) ? body.care : []
  const said = [
    question,
    ...talk.map(({ me }) => me),
    ...earlier.split('\n').map((row) => row.split(': ')[0]),
  ]
  const careful = care.includes('eating') || said.some((words) => careOf(words) === 'eating')
  const noGoal = care.includes('baby') || said.some(noDeficit)
  const diary = { ...planned, noGoal }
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
    careful,
    send,
    money,
    signal: stop.signal,
  })
    .catch((error) => {
      const known = refusalOf(error)
      // Never expose prompts, raw upstream errors or lines of the diary.
      send({ error: known instanceof UserError ? known.message : 'Ответ не дошёл. Спроси ещё раз.' })
    })
    .finally(() => clearInterval(beat))
    .then(() => money.close().catch(() => {}))
    .finally(() => writer.close().catch(() => {}))
  ctx?.waitUntil?.(work)
  return new Response(pipe.readable, {
    headers: STREAM,
  })
}

async function converse({
  key,
  diary,
  question,
  image,
  talk,
  earlier,
  kazakh,
  careful,
  send,
  money,
  signal,
}) {
  send({ open: true })
  const { today, hour } = diary
  const known = new Known().add(question, true).add(earlier, true).add(`${today} ${hour}`)
  for (const { me, it } of talk) known.add(me, true).add(it, true)
  let card = null,
    offered = false
  const answer = new Answer({
    known,
    send,
    // The card of a food says yes or how much by itself.
    headless: () => card?.kind === 'eat',
    offered: () => offered,
    // A question about vomiting, starving or hating oneself: no diary, no card and no number, also in what follows.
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

  const first =
    image || careful
      ? []
      : firstLook(question, talk).filter(({ name }) => !(diary.noGoal && name === 'weight'))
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
    const input =
      RULES + tokensOf(JSON.stringify(image ? messages.slice(0, -1) : messages)) + (image ? PICTURE : 0)
    const room = await money.book(input, [MAX_TOKENS, SHORT])
    const stream = client.messages.stream(
      {
        model: MODEL,
        max_tokens: room,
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
    let received = '',
      usage = null
    stream.on('streamEvent', (event) => {
      if (event.type === 'message_start') usage = event.message.usage
      if (event.type === 'content_block_start' && event.content_block.type === 'tool_use')
        send({ look: event.content_block.name })
      if (event.type === 'content_block_delta') {
        const { text: words, partial_json: json, thinking } = event.delta
        received += words ?? json ?? thinking ?? ''
      }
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
      money.count(unfinished(usage, received, error, input))
      if (!again || said || signal.aborted || !passing(error)) throw error
      again = false
      round--
      await new Promise((done) => setTimeout(done, PAUSE))
      continue
    }
    money.count(message.usage)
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
    // Claude has to know which of its offers nobody can see.
    for (const result of results)
      if (result.card && result !== shown && isOffer(result.name)) result.text += '\n' + NOT_SHOWN
    if (offered && isOffer(shown?.name)) shown.text += '\n' + INSTEAD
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
