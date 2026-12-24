// Stretches and joint moves that the site knows how to draw: the words of a plan that name them, in
// Russian, Kazakh and English, and one short line how to do them. What it does not know keeps its own words.
import { fold } from './kazakh.js'

// `at` is the position of the body in the drawing. `sides: 2` means left and then right.
const stretch = (id, name, how, at, sides, words) => ({ id, name, how, at, sides, words, hold: true })
const joint = (id, name, how, words) => ({ id, name, how, sides: 1, words })

// The order matters: «передняя поверхность бедра» is asked before «бедро».
export const MOVES = [
  stretch(
    'quad',
    'Передняя поверхность бедра',
    'Стоя, подтяни пятку к ягодице',
    'stand',
    2,
    /передн\p{L}* (?:поверхност\p{L}* )?бедр|квадрицепс|саннын алд|quad|front (?:of )?thigh/iu,
  ),
  stretch(
    'hamstring',
    'Задняя поверхность бедра',
    'Сидя, наклонись к прямой ноге',
    'sit',
    2,
    /задн\p{L}* (?:поверхност\p{L}* )?бедр|бицепс\p{L}* бедр|саннын арт|hamstring|back (?:of )?thigh/iu,
  ),
  stretch(
    'butterfly',
    'Внутренняя поверхность бедра',
    'Сидя, соедини стопы и опусти колени',
    'sit',
    1,
    /внутренн\p{L}* (?:поверхност\p{L}* )?бедр|приводящ|бабочк|саннын ишк|кобелек|butterfly|adductor|groin/iu,
  ),
  stretch(
    'glute',
    'Ягодицы',
    'Лёжа, положи лодыжку на другое колено и подтяни ноги к себе',
    'lie',
    2,
    /ягодиц|ягодичн\p{L}*(?! мост)|боксе(?!\p{L}*\s+тарт)|glute|figure.?(?:four|4)|piriformis/iu,
  ),
  stretch(
    'hip',
    'Сгибатели бедра',
    'Стоя на одном колене, подай таз вперёд',
    'kneel',
    2,
    /сгибател\p{L}* (?:бедр|таз)|подвздош|жамбас|тазобедр|^таз|hip flexor|^hips?(?!\p{L})/iu,
  ),
  stretch(
    'knees',
    'Поясница',
    'Лёжа, подтяни оба колена к груди',
    'lie',
    1,
    /поясниц|низ\p{L}* спин|^бел(?!\p{L}*[\s-]*(?:бу|тем))|колен\p{L}* к груди|lower back|knees? to chest/iu,
  ),
  stretch(
    'child',
    'Поза ребёнка',
    'Сядь на пятки и вытяни руки вперёд',
    'kneel',
    1,
    /поз\p{L}* реб[её]нк|бала калп|child'?s? pose/iu,
  ),
  stretch(
    'calf',
    'Икры',
    'Упрись руками в стену, пятка на полу',
    'stand',
    2,
    /икр|голен|балтыр|cal(?:f|ves)/iu,
  ),
  stretch(
    'chest',
    'Грудь',
    'Упрись предплечьем в стойку и шагни вперёд',
    'stand',
    2,
    /груд|кеуде|chest|pec(?!\p{L})/iu,
  ),
  stretch(
    'triceps',
    'Трицепс',
    'Заведи руку за голову и потяни за локоть',
    'stand',
    2,
    /трицепс|triceps/iu,
  ),
  stretch('shoulder', 'Плечи', 'Тяни прямую руку перед грудью', 'stand', 2, /плеч|^иык|shoulder|delt/iu),
]
export const JOINTS = [
  joint(
    'neck',
    'Наклоны головы',
    'Плавно, без кругов',
    /(?:наклон|поворот|вращ)\p{L}* (?:головы|шеи)|мойын|neck/iu,
  ),
  joint(
    'shoulders',
    'Круги плечами',
    'Вперёд и назад',
    /(?:круг|вращ)[^,;]*плеч|иык[^,;]*айналдыр|shoulder (?:roll|circle)/iu,
  ),
  joint(
    'arms',
    'Круги руками',
    'Вперёд и назад',
    /(?:круг|вращ|мах)[^,;]*рук|кол(?:ды|ынды|мен)?(?!\p{L})[^,;]*айналдыр|arm (?:circle|swing)/iu,
  ),
  joint(
    'trunk',
    'Повороты корпуса',
    'Таз стоит на месте',
    /поворот\p{L}* (?:корпус|туловищ)|кеуде\p{L}* бур|torso twist/iu,
  ),
  joint(
    'hips',
    'Круги тазом',
    'В одну сторону и в другую',
    /(?:круг|вращ)[^,;]*(?:таз|б[её]д)|жамбас[^,;]*айналдыр|hip circle/iu,
  ),
  joint(
    'legs',
    'Круги коленями',
    'Ноги вместе, руки на коленях',
    /(?:круг|вращ)[^,;]*колен|тизе[^,;]*айналдыр|knee circle/iu,
  ),
  joint('swing', 'Махи ногами', 'Держись за опору', /мах[^,;]*ног|аяк\p{L}*[^,;]*сермеу|leg swing/iu),
  joint(
    'ankle',
    'Круги стопами',
    'Носок стоит на полу',
    /(?:круг|вращ)[^,;]*(?:стоп|голеностоп)|табан[^,;]*айналдыр|ankle circle/iu,
  ),
  joint('squat', 'Приседания без веса', 'Спина прямая, пятки на полу', /присед|отырып.?тур|squat/iu),
]
const byId = new Map([...MOVES, ...JOINTS].map((move) => [move.id, move]))
export const moveById = (id) => byId.get(id) ?? null

const POSITIONS = [
  ['kneel', /на (?:одном )?колен[еи]|тизерле|тизе[^,;]* туру|kneel/iu],
  ['sit', /сидя|отырып|seated|sitting/iu],
  ['lie', /л[её]жа|жатып|lying/iu],
  ['stand', /стоя(?! на)|турып|standing/iu],
]
const position = (words) => POSITIONS.find(([, test]) => test.test(words))?.[0]

// The stretch that the words mean: its drawing is given only when it stands, sits or lies as they say.
export function stretchOf(name, tip = '') {
  const [head, more] = [fold(name), fold(tip)]
  const found =
    MOVES.find(({ words }) => words.test(head) && !(more && MOVES[6].words.test(more))) ??
    MOVES.find(({ words }) => words.test(more))
  if (!found) return null
  const said = position(head + ' ' + more)
  return { move: found, fits: !said || said === found.at }
}
// "Вращения тазом и коленями" are two moves, so all that are named.
export const jointsOf = (text) => JOINTS.filter(({ words }) => words.test(fold(text)))

// Advice that nearly every plan gives, in one language with everything around it. {} keeps the number.
const ADVICE = [
  [
    /(?:не беги|не бегай|жугирмейсин|жугирме)[^.]*(?:шаг|ид[иё]|журесин|жур(?!\p{L}))/iu,
    'Не беги, иди быстрым шагом',
  ],
  [
    /(?:не можешь говорить|сойлей алма)[^.]*?(\d+(?:[.,]\d+)?)\s*%/iu,
    'Если не можешь говорить, снизь наклон до {} %',
  ],
  [/(?:поручн|тутка\p{L}* суйенбе|handrail)/iu, 'Не держись за поручни'],
  [/(?:без боли|не через боль|ауыртпай|ауырмайтындай)/iu, 'Тяни без боли'],
  [/(?:без рывк|не пружин|серпилме|жулкыма|don'?t bounce)/iu, 'Без рывков'],
  [/(?:не задерживай дых|дыши|дем алуды устама|демд?и устама|hold your breath)/iu, 'Дыши ровно'],
]
// The sentences of an advice: known ones in Russian like the rest of the diary, others as they are.
export function adviceOf(text) {
  const list = []
  for (const sentence of text
    .replace(/(\D)[.!](?=\s|$)/gu, '$1\n')
    .split('\n')
    .filter((s) => /\p{L}{2}/u.test(s))) {
    const pieces = sentence.split(/,\s+/)
    const known = (words) => {
      for (const [test, russian] of ADVICE) {
        const found = test.exec(fold(words))
        if (found) return russian.replace('{}', (found[1] ?? '').replace('.', ','))
      }
      return null
    }
    const each = pieces.map(known)
    const whole = known(sentence)
    list.push(...(pieces.length > 1 && each.every(Boolean) ? each : [whole ?? sentence.trim()]))
  }
  return [...new Set(list)]
}
