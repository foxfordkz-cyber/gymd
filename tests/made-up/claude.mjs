// A stand-in for the Messages API that speaks its real protocol: server-sent events with the names and fields of
// https://platform.claude.com/docs/en/build-with-claude/streaming, text in small pieces, tool inputs as partial
// JSON, a thinking block with a signature, a ping. It knows nothing about food: the tests or `stand` below say
// what it answers. Tokens are a guess of four signs, only a real key counts them.
const pieces = (text, size) => text.match(new RegExp(`[^]{1,${size}}`, 'g')) ?? ['']
const tokens = (value) => Math.ceil(JSON.stringify(value ?? '').length / 4)

let count = 0
// `blocks`: { think }, { text } or { tool, input }.
export function events(blocks, { stop, usage = {}, model = 'claude-sonnet-5-6' } = {}) {
  const list = [
    {
      type: 'message_start',
      message: {
        id: 'msg_made_up_' + ++count,
        type: 'message',
        role: 'assistant',
        model,
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: {
          input_tokens: 40,
          cache_creation_input_tokens: 0,
          cache_read_input_tokens: 0,
          output_tokens: 1,
          ...usage,
        },
      },
    },
    { type: 'ping' },
  ]
  let output = 1
  blocks.forEach((block, index) => {
    const start = (content_block) => list.push({ type: 'content_block_start', index, content_block })
    const delta = (value) => list.push({ type: 'content_block_delta', index, delta: value })
    if ('think' in block) {
      start({ type: 'thinking', thinking: '', signature: '' })
      delta({ type: 'signature_delta', signature: block.think })
    } else if (block.tool) {
      start({ type: 'tool_use', id: 'toolu_made_up_' + ++count, name: block.tool, input: {} })
      const sent = block.raw ?? JSON.stringify(block.input ?? {})
      delta({ type: 'input_json_delta', partial_json: '' })
      for (const partial_json of pieces(sent, 17)) delta({ type: 'input_json_delta', partial_json })
      output += tokens(sent)
    } else {
      start({ type: 'text', text: '' })
      for (const text of pieces(block.text, 5)) delta({ type: 'text_delta', text })
      output += tokens(block.text)
    }
    list.push({ type: 'content_block_stop', index })
  })
  const stop_reason = stop ?? (blocks.some(({ tool }) => tool) ? 'tool_use' : 'end_turn')
  list.push(
    {
      type: 'message_delta',
      delta: { stop_reason, stop_sequence: null },
      usage: { output_tokens: usage.output_tokens ?? output },
    },
    { type: 'message_stop' },
  )
  return list
}
export const encode = (event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`

// What the protocol refuses with a 400. A request that passes here has the shape of the documentation.
export function wrong(body) {
  const { model, max_tokens, messages, tools = [], tool_choice, thinking, output_config, system } = body
  if (!model || !(max_tokens > 0) || !messages?.length)
    return 'model, max_tokens and messages are required'
  if ('temperature' in body || 'top_p' in body || 'top_k' in body) return 'sampling is not supported'
  if (thinking && thinking.type !== 'adaptive') return 'thinking cannot be turned off'
  if (tool_choice && !['auto', 'none'].includes(tool_choice.type)) return 'tool use cannot be forced'
  if (output_config?.effort && !['low', 'medium', 'high', 'xhigh', 'max'].includes(output_config.effort))
    return 'effort'
  for (const { name, input_schema } of tools)
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(name) || input_schema?.type !== 'object') return 'tool ' + name
  const marks =
    JSON.stringify([system, tools, messages]).split('"cache_control"').length -
    1 +
    (body.cache_control ? 1 : 0)
  if (marks > 4) return 'at most 4 cache breakpoints'
  let open = []
  for (const [i, { role, content }] of messages.entries()) {
    if (role !== (i % 2 ? 'assistant' : 'user')) return 'roles must alternate'
    const blocks = typeof content === 'string' ? [{ type: 'text', text: content }] : content
    if (!blocks.length || blocks.some((b) => b.type === 'text' && !b.text.trim())) return 'empty text'
    const results = blocks.filter((b) => b.type === 'tool_result').map((b) => b.tool_use_id)
    if (role === 'user' && open.join() !== results.join()) return 'every tool_use needs its tool_result'
    open = role === 'assistant' ? blocks.filter((b) => b.type === 'tool_use').map((b) => b.id) : []
  }
  if (messages.at(-1).role === 'assistant') return 'no prefill'
  return null
}

// --- a small brain for the pages that are tried by hand and in the browser ---

const textOf = (content) =>
  typeof content === 'string'
    ? content
    : content.map((b) => b.text ?? (typeof b.content === 'string' ? b.content : '')).join('\n')
const find = (text, words) => words.exec(text)?.[1]

const PLAN = [
  [
    1,
    'Верх',
    [
      ['Отжимания', 3, 12],
      ['Подтягивания', 3, 6],
    ],
  ],
  [
    3,
    'Ноги',
    [
      ['Приседания без веса', 4, 20],
      ['Выпады без веса', 3, 12],
    ],
  ],
].map(([weekday, name, lifts]) => ({
  weekday,
  name,
  lifts: lifts.map(([lift, sets, reps]) => ({ name: lift, sets, reps })),
}))
const SKILLS = [
  {
    words: /сникерс/i,
    call: {
      tool: 'may_eat',
      input: {
        wanted: [{ name: 'Сникерс', grams: 50, guess: { kcal: 488, protein: 8, fat: 24, carbs: 60 } }],
      },
    },
    ru: () => 'После него проще всего обычный ужин с белком.\n> Что на ужин?\n> Запиши это',
    kk: () => 'Кейін ақуызы бар әдеттегі кешкі ас жетеді.\n> Кешке не жеймін?\n> Жазып қой',
  },
  {
    words: /перенес|ауыстыр/i,
    call: { tool: 'offer_move', input: { from: 1, to: 2 } },
    ru: () => 'Среда вместо вторника.\nОстальные дни останутся на месте.\n> Что в этой тренировке?',
    kk: () => 'Сейсенбінің орнына сәрсенбі.\nБасқа күндер орнында қалады.\n> Бұл жаттығуда не бар?',
  },
  {
    words: /план|жоспар/i,
    call: { tool: 'offer_week', input: { whole: true, days: PLAN } },
    ru: () =>
      'Два дня, без железа.\nМежду ними отдых, начать можно с малого.\n> Добавь кардио\n> Сделай три дня',
    kk: () => 'Екі күн, құралсыз.\nАрасында демалыс бар.\n> Кардио қос\n> Үш күн қыл',
  },
  {
    words: /успею|май|мамыр|похуде|салмақ|вес(?![а-я])/i,
    call: { tool: 'weight', input: {} },
    ru: (seen) =>
      `Почти, к ${Number(find(seen, /по нынешнему темпу около \d+-\d+-(\d+)/) ?? 0) || 'середине'} мая.\nТемп спокойный, ${find(seen, /темп: −(\d+)/) ?? ''} г в неделю. Так и держи.\n> Как прошла неделя?\n> Что на ужин?`,
    kk: (seen) =>
      `Дерлік үлгересің.\nҚарқын бір қалыпты, аптасына ${find(seen, /темп: −(\d+)/) ?? ''} г.\n> Аптам қалай өтті?\n> Кешке не жеймін?`,
  },
  {
    words: /лучше|пайдалы|жеңіл/i,
    call: { tool: 'compare', input: { foods: [{ name: 'Творог' }, { name: 'Куриное филе' }] } },
    ru: () =>
      'Курица, белка в ней больше.\nТворог удобнее на ночь, он готов сразу.\n> Запиши курицу\n> Что на ужин?',
    kk: () => 'Тауық еті, онда ақуыз көбірек.\nСүзбе кешке ыңғайлы.\n> Кешке не жеймін?',
  },
  {
    words: /торт|пропало|вчера|кеше/i,
    call: { tool: 'week', input: {} },
    ru: (seen) =>
      `Нет, ничего не пропало.\nЗа неделю в среднем ${find(seen, /в среднем (\d+)/)} ккал, один день этого не меняет. Сегодня обычный день.\n> Что на ужин?\n> Успею ли я к маю?`,
    kk: (seen) =>
      `Жоқ, бәрі орнында.\nАптасына орта есеппен ${find(seen, /в среднем (\d+)/)} ккал, бір күн ештеңе өзгертпейді.\n> Кешке не жеймін?`,
  },
]

// `delay` is the time to the first word, `pace` the time between two pieces.
export function stand(body) {
  const last = body.messages.at(-1)
  const said = textOf(last.content)
  const question = body.messages
    .filter(({ role, content }) => role === 'user' && !content.some?.((b) => b.type === 'tool_result'))
    .map(({ content }) => textOf(content))
    .at(-1)
  const own = question.slice(question.lastIndexOf('Вопрос человека:'))
  const lang = /Язык ответа: казахский/.test(question) ? 'kk' : 'ru'
  const skill = SKILLS.find(({ words }) => words.test(own))
  const back = Array.isArray(last.content) && last.content.some((b) => b.type === 'tool_result')
  const seen = body.messages.map(({ content }) => textOf(content)).join('\n')
  if (skill && !back && !/Из дневника \((?:weight|week)\)/.test(said))
    return [{ think: 'made-up-signature' }, skill.call]
  if (skill) return [{ text: skill[lang](seen) }]
  return [
    {
      text:
        lang === 'kk'
          ? 'Бұл тексеру серверінің жауабы.\nСұрағыңды басқаша қойып көр.\n> Бүгін қанша қалды?'
          : 'Это ответ проверочного сервера.\nСпроси ещё о чём-нибудь.\n> Сколько мне осталось?',
    },
  ]
}
