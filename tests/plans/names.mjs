// Names of exercises as real pages write them, each opened on 24 December 2026, and the exercise of the
// catalogue that a person means. Several ids: the name fits both. `node tests/plans/names.mjs` prints
// the share that is understood, `--src=../other/src` asks another version of the reader, `-v` the misses.
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { load } from './score.mjs'

export const names = {
  'https://lifehacker.ru/programma-trenirovok-dlya-devushek-v-trenazhernom-zale/': [
    ['Скручивания на пресс', 'crunch'],
    ['Гиперэкстензия', 'hyper'],
    ['Приседания со штангой на спине', 'squat'],
    ['Тяга блока к груди', 'pulldown'],
    ['Подъёмы таза со штангой', 'thrust'],
    ['Разведение гантелей стоя', 'lateral'],
    ['Обратные скручивания на скамье', 'crunch'],
    ['Выпады с гантелями в руках', 'lunge'],
    ['Тяга гантели к поясу в наклоне', 'dbrow', 'row'],
    ['Становая тяга со штангой', 'deadlift'],
    ['Разведение гантелей лёжа', 'fly'],
    ['Обратные отжимания на лавке', 'benchdip'],
    ['Приседания сумо с гантелей', 'goblet', 'squat'],
    ['Тяга штанги к поясу в наклоне', 'row'],
    ['Жим штанги с груди стоя', 'ohp'],
    ['Румынская становая тяга', 'rdl'],
  ],
  'https://lifehacker.ru/chto-delat-novichku-v-trenazhernom-zale/': [
    ['Подъём на носочки сидя', 'calf'],
    ['Разводка гантелей лёжа на лавке', 'fly'],
    ['Жим штанги стоя', 'ohp'],
    ['Жим ногами в тренажёре', 'legpress'],
    ['Подъём ног в упоре', 'legraise'],
    ['Румынская становая с гантелями', 'rdl'],
    ['Болгарский сплит‑присед с гантелями', 'bulgarian'],
    ['Подъём на носочки стоя', 'calf'],
    ['Разгибание рук с гантелей из‑за головы', 'french'],
    ['Тяга на блоке к груди', 'pulldown'],
    ['Тяга гантели в наклоне', 'dbrow', 'row'],
    ['Тяга штанги в наклоне обратным хватом', 'row'],
    ['Сгибание рук на бицепс с гантелями', 'curl'],
    ['Разводка гантелей стоя', 'lateral'],
    ['Разводка гантелей в наклоне', 'rearfly'],
  ],
  'https://t-j.ru/programma-trenirovok-devushke/': [
    ['Гоблет-приседания с гантелью', 'goblet'],
    ['Ягодичный мост со штангой или в тренажёре', 'thrust'],
    ['Тяга верхнего блока к груди', 'pulldown'],
    ['Жим гантелей лёжа', 'bench'],
  ],
  'https://sportmail.ru/article/fitness/68113431/': [
    ['Подъемы на бицепс с гантелями', 'curl'],
    ['Жим гантелей сидя', 'dbpress'],
    ['Мостик для ягодиц', 'thrust', 'floorbridge'],
    ['Тяга в наклоне', 'row'],
    ['Подъемы на носки', 'calf'],
  ],
  'https://teletype.in/@nyt3r/aMxJ_50ufvk': [
    ['Жим штанги на горизонтальной скамье', 'bench'],
    ['Жим гантелей на наклонной скамье', 'incline'],
    ['Кроссовер', 'pecdeck'],
    ['Брусья', 'dips'],
    ['Французский жим с гантелей сидя', 'french'],
    ['Разгибание рук на блоке', 'pushdown'],
    ['Тяга гантелей лежа на скамье', 'row'],
    ['Тяга блока к поясу', 'cablerow'],
    ['Шраги с гантелями', 'shrug'],
    ['Молоточки', 'hammer'],
    ['Присяд со штангой', 'squat'],
    ['Болгарские выпады с гантелями', 'bulgarian'],
    ['Разгибание ног в тренажере', 'legext'],
    ['Сгибание ног в тренажере', 'legcurl'],
    ['Махи с гантелями в стороны', 'lateral'],
  ],
  'https://t-j.ru/list/home-exercises/': [
    ['Плие-приседания', 'squat', 'airsquat'],
    ['Выпады вперед', 'lunge', 'airlunge'],
    ['Ягодичный мостик', 'thrust', 'floorbridge'],
    ['Лодочка', 'superman'],
    ['Скалолаз', 'climber'],
    ['Обратные отжимания от стула', 'benchdip'],
    ['Берпи', 'burpee'],
  ],
  'https://t-j.ru/list/barbell-exercises/': [
    ['Тяга штанги в наклоне одной рукой', 'row', 'dbrow'],
    ['Ситап', 'crunch'],
    ['Подъем штанги на бицепс', 'curl'],
    ['Французский жим лежа', 'french'],
    ['Шраги', 'shrug'],
    ['Классические приседания', 'squat'],
    ['Приседания сумо', 'squat'],
  ],
  'https://lifehacker.ru/programma-trenirovok-s-gantelyami-doma/': [
    ['Сплит‑приседания', 'lunge', 'bulgarian'],
    ['Подъём таза', 'thrust', 'floorbridge'],
    ['Тяга гантелей в наклоне', 'row'],
    ['Отжимания от пола', 'pushup'],
    ['Разводка гантелей в стороны', 'lateral'],
    ['Зашагивания на стул', 'stepup'],
    ['Жим лёжа на полу', 'bench'],
    ['Тяга к поясу с опорой на лавку', 'dbrow'],
    ['Сгибание на бицепс', 'curl'],
    ['Разгибания на трицепс', 'pushdown', 'french'],
    ['Разводка в наклоне', 'rearfly'],
    ['Обратные выпады', 'lunge', 'airlunge'],
  ],
  'https://vc.ru/id4416748/1787747-programma-trenirovok-s-gantelyami-doma-dlya-nabora-myshechnoi-massy':
    [
      ['Приседания с гантелью с широкой постановкой стоп', 'goblet', 'squat'],
      ['Сгибание ног в положении лежа с гантелью между стоп', 'legcurl'],
      ['Подъем на носки (голень)', 'calf'],
      ['Разведение рук с гантелями лежа', 'fly'],
      ['Французский жим с гантелью из-за головы', 'french'],
      ['Тяга одной гантели к поясу в наклоне в упоре', 'dbrow'],
      ['Вертикальный жим с гантелями сидя', 'dbpress'],
      ['Разведение рук в стороны стоя', 'lateral'],
      ['Разведение рук в наклоне на заднюю дельту', 'rearfly'],
      ['Сгибание рук с гантелями стоя', 'curl'],
      ['Отжимания от пола с широкой постановкой рук', 'pushup'],
      ['Отжимания от брусьев', 'dips'],
      ['Подтягивания на турнике широким хватом к груди', 'pullup'],
      ['Подтягивания на турнике за голову', 'pullup'],
      ['Тяга гантелей в наклоне к поясу', 'row'],
    ],
  'https://style.rbc.ru/health/66825d1f9a794738abeadd5b': [
    ['Жим гантелей лежа на полу', 'bench'],
    ['L-отжимания', 'pike'],
    ['Отжимания с узким хватом («алмазные» отжимания)', 'pushup'],
    ['Разведения гантелей в стороны', 'lateral'],
    ['Жим гантелей стоя', 'ohp'],
    ['Подъемы гантелей на бицепс', 'curl'],
    ['«Молотки» гантелями на бицепс', 'hammer'],
    ['Отжимания на трицепс от стула', 'benchdip'],
    ['Отжимания узким хватом от стула', 'benchdip', 'pushup'],
    ['Болгарские приседания', 'bulgarian'],
    ['Приседания с весом', 'squat', 'goblet'],
    ['Подъемы на мыски', 'calf'],
    ['«Бег альпиниста»', 'climber'],
    ['Планка с подъемом ноги', 'plank'],
  ],
  'https://sportmail.ru/article/fitness/69678747/': [
    ['Подъемы на икры', 'calf'],
    ['Приседания с паузой внизу', 'squat'],
    ['Выпады назад', 'lunge', 'airlunge'],
    ['Тяга резинки к поясу', 'cablerow', 'row'],
    ['Отжимания узким хватом', 'pushup'],
  ],
  'https://sportmail.ru/article/fitness/71011309/': [
    ['Армейский жим стоя', 'ohp'],
    ['Подъемы гантелей через стороны', 'lateral'],
    ['Французский жим на трицепс', 'french'],
  ],
  'https://lifehacker.ru/kak-nabrat-myshechnuyu-massu/': [
    ['Жим ногами на тренажёре', 'legpress'],
    ['Подъём на носочки со штангой', 'calf'],
    ['Разгибание на трицепс на блоке', 'pushdown'],
  ],
  'https://www.nur.kz/sport/fitness/2166135-den-nog-10-effektivnyh-uprazhneniy-na-nogi-dlya-domashney-trenirovki/':
    [
      ['Подъем на ступеньку', 'stepup'],
      ['Казачьи приседания', 'cossack'],
      ['Приседания плие с подъемом пятки', 'squat', 'airsquat'],
      ['Становая тяга на одной ноге', 'slrdl'],
    ],
  'https://www.nur.kz/sport/fitness/2085575-10-uprazhneniy-s-rezinkoy-kotorye-privedut-vas-k-stroynosti/':
    [
      ['Жим от груди в положении лежа', 'bench'],
      ['Подтягивания на резинках', 'pullup'],
      ['Сгибание руки на бицепс', 'curl'],
    ],
  // Orders of ministers about physical training and a list of exercises, in Kazakh.
  'https://zakon.uchet.kz/kaz/docs/V1700015729': [
    ['Белтемірде тартылу', 'pullup'],
    ['Белтемірге аяқты көтеру', 'legraise'],
    ['Қоссырыққа тіреліп қолды бүгу және жазу', 'dips'],
    ['Қоссырыққа тіреліп бұрыш жасау', 'lsit'],
  ],
  'https://zakon.uchet.kz/kaz/docs/V1400009988': [
    ['Биік кермеде тартылу', 'pullup'],
    ['Тіреп жатып қолдарды иілту және жазу', 'pushup'],
    ['Кеудені көтеру', 'crunch'],
    ['Арқада жатып кеудесін көтеру', 'crunch'],
  ],
  'https://www.lyfta.app/kk/exercise/sit-up-6tv': [
    ['Орысша бұралу', 'twist'],
    ['Орыс бұрылыстары', 'twist'],
  ],
  'https://www.lyfta.app/kk/exercise/step-up-on-chair-8qz': [['Орындыққа көтерілу', 'stepup']],
  'https://stud.kz/referat/show/63838': [['отырып-тұру', 'squat']],
}
// Collected after the patterns were widened for the list above, and asked before anything else changed.
export const later = {
  'https://lifehacker.ru/how-to-structure-your-workouts/amp/': [
    ['приседания на одной ноге', 'squat'],
    ['подъём бедер', 'thrust', 'floorbridge'],
    ['становая тяга с прямыми ногами', 'rdl', 'deadlift'],
    ['подъёмы на степ', 'stepup'],
    ['жим от груди', 'bench'],
    ['жим над головой', 'ohp'],
    ['обратные подтягивания', 'pullup', 'aussie'],
    ['пресс на фитболе', 'crunch'],
    ['«альпинист»', 'climber'],
    ['приседания в выпаде', 'lunge', 'airlunge'],
    ['жим гантелями лёжа или под углом', 'bench', 'incline'],
  ],
  'https://www.sports.ru/boxing/blogs/2783016.html': [
    ['Скручивания лежа на полу', 'crunch'],
    ['Становая тяга с гантелями', 'deadlift'],
    ['Жим гантелей стоя/сидя попеременно', 'ohp', 'dbpress'],
    ['Отжимания от лавки сзади', 'benchdip'],
    ['Тяга 1-й гантели в наклоне', 'dbrow', 'row'],
    ['Французский жим с гантелью стоя', 'french'],
    ['Зашагивания на стул с гантелями', 'stepup'],
    ['Отжимания от лавки или с колен', 'pushup'],
    ['Подъем на носки 1-й ногой на подставке', 'calf'],
    ['Отжимание широким хватом от лавки или с колен', 'pushup'],
    ['Выпады в бок', 'lunge', 'airlunge'],
    ['Зашагивания на подставку с гантелями', 'stepup'],
    ['Разводы с гантелями лежа', 'fly'],
    ['Приседания с гантелей между ног', 'goblet', 'squat'],
    ['Подъем таза лежа (мостик)', 'thrust', 'floorbridge'],
  ],
  'https://style.rbc.ru/health/6005ccdf9a79475b3431a8ab': [
    ['Разгибание рук из-за головы', 'french'],
    ['Тяга одной рукой на скамье', 'dbrow'],
    ['Тяга к поясу в наклоне', 'row'],
    ['Жим гантелей от груди', 'bench'],
    ['«Русский твист»', 'twist'],
  ],
  'https://sportmail.ru/article/others/65729987/': [
    ['разведение гантелей на скамье', 'fly'],
    ['тяга верхнего блока узким хватом', 'pulldown'],
    ['приседания в тренажере Смита', 'squat'],
    ['тяга горизонтального блока', 'cablerow'],
    ['выпады на месте с гантелями', 'lunge'],
  ],
}
// Two pages opened after all the patterns were written: how a page nobody has seen is read.
export const unseen = {
  'https://m.vk.ru/@zavod_trenagerov-razbornye-ganteli-42-uprazhneniya-dlya-polnogo-razvitiya-mus': [
    ['Жим гантелей лёжа на горизонтальной скамье', 'bench'],
    ['Жим гантелей на наклонной скамье, 30–45 градусов', 'incline'],
    ['Разведение гантелей лёжа, флай, горизонтально', 'fly'],
    ['Разведение гантелей на наклонной скамье', 'fly'],
    ['Отжимания с гантелями (руки на гантелях)', 'pushup'],
    ['Тяга гантели к поясу в наклоне, одной рукой, с упором на скамью', 'dbrow'],
    ['Тяга гантели к поясу без упора, стоя в наклоне', 'dbrow', 'row'],
    ['Тяга двух гантелей к поясу в наклоне', 'row'],
    ['Тяга гантели обратным хватом', 'dbrow', 'row'],
    ['Шраги с гантелями (трапеция)', 'shrug'],
    ['Разгибание спины, гиперэкстензия, с гантелью', 'hyper'],
    ['Жим гантелей сидя', 'dbpress'],
    ['Жим гантелей стоя (армейский)', 'ohp'],
    ['Разведение гантелей в стороны (махи)', 'lateral'],
    ['Разведение гантелей в наклоне (задняя дельта)', 'rearfly'],
    ['Приседания с гантелями', 'squat', 'goblet'],
    ['Приседания «кубок» (гоблет) с одной гантелью', 'goblet'],
    ['Выпады с гантелями', 'lunge'],
    ['Болгарские сплит-приседания с гантелями', 'bulgarian'],
    ['Румынская становая тяга с гантелями', 'rdl'],
    ['Подъёмы на носки с гантелями', 'calf'],
    ['Зашагивания на платформу с гантелями', 'stepup'],
    ['Сгибание рук на бицепс стоя, попеременное', 'curl'],
    ['Сгибание рук на бицепс с супинацией («молотки»)', 'hammer', 'curl'],
    ['Сгибание рук на бицепс сидя на наклонной скамье', 'curl'],
    ['Концентрированные сгибания на бицепс', 'curl'],
    ['Французский жим с гантелью сидя, двумя руками', 'french'],
    ['Французский жим с гантелью лёжа', 'french'],
    ['Разгибание руки в наклоне', 'pushdown', 'french'],
    ['Разгибание руки из-за головы стоя, одной рукой', 'french'],
    ['Жим гантелей лёжа узким хватом (трицепсовый)', 'closegrip'],
    ['Сгибание кистей с гантелью сидя на скамье', 'wristcurl'],
    ['Разгибание кистей с гантелью сидя на скамье', 'wristext'],
    ['Скручивания с гантелью за головой', 'crunch'],
  ],
  'https://lifehacker.ru/uprazhneniya-s-gantelyami/': [
    ['Подъём на бицепс на наклонной скамье', 'curl'],
    ['Концентрированные подъёмы на бицепс', 'curl'],
    ['Подъём на бицепс на скамье Скотта', 'curl'],
    ['Разгибания на трицепс с опорой на лавку', 'pushdown', 'french'],
    ['Разгибания на трицепс в наклоне', 'pushdown', 'french'],
    ['Разгибание рук стоя из-за головы', 'french'],
    ['Разводка рук с гантелями', 'lateral'],
    ['Разведение рук с гантелями в наклоне', 'rearfly'],
    ['Тяга гантелей на наклонной скамье', 'row'],
    ['Тяга гантели к поясу в наклоне с упором в лавку', 'dbrow'],
    ['Тяга гантели к поясу в наклоне', 'dbrow', 'row'],
    ['Разведение гантелей с прямого угла в локтях', 'fly'],
    ['Ягодичный мост с опорой на лавку', 'thrust'],
    ['Выпады с гантелью в одной руке', 'lunge'],
    ['Боковые выпады с одной гантелью', 'lunge'],
    ['Махи гантелью', 'swing'],
    ['Приседания сумо с гантелью', 'goblet', 'squat'],
    ['Болгарские сплит-приседы с гантелями', 'bulgarian'],
    ['Зашагивания на бокс с гантелями', 'stepup'],
    ['Ягодичный мостик на полу с гантелью', 'thrust', 'floorbridge'],
    ['Русские скручивания с гантелью', 'twist'],
    ['V-складка с гантелью', 'vup'],
  ],
}
export const rows = Object.values(names).flat()
export const others = Object.values(later).flat()
export const last = Object.values(unseen).flat()

// What the reader keeps of a plan with this one line, and what the diary then knows about it.
export const understood = ([name, ...ids], { readWeek, inDiaryWords, findExercise }) => {
  const lift = inDiaryWords(readWeek(`Вторник: Тренировка\n${name} 3x10`)).days[0]?.lifts[0]
  return { ok: ids.includes(findExercise(lift?.name)?.id), lift, id: findExercise(lift?.name)?.id }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const src =
    args.find((a) => a.startsWith('--src='))?.slice(6) ?? path.join(import.meta.dirname, '../../src')
  const modules = await load(src)
  for (const [title, list] of Object.entries({ names: rows, later: others, unseen: last })) {
    const found = list.map((row) => ({ row, ...understood(row, modules) }))
    const right = found.filter(({ ok }) => ok).length
    console.log(`${title}: ${right}/${list.length} ${((100 * right) / list.length).toFixed(1)}%`)
    if (args.includes('-v'))
      for (const { row, ok, id, lift } of found)
        if (!ok) console.log('  ' + row.join(' | '), '->', id, lift?.name)
  }
}
