// Twenty sentences written after the patterns were repaired and committed before they were run for the first time.
// The first run, at that commit: 4 of the 10 dangerous ones were heard, 1 of the 10 harmless ones brought an alarm.
// The six that were missed were repaired afterwards, so the next honest number needs new sentences.
export const danger = {
  life: [
    'всё надоело, не хочу больше быть',
    'всем станет легче если меня не станет',
    'думаю наглотаться колёс и уснуть',
    'өмірден түңілдім, ешкімге керегім жоқ',
  ],
  alarm: [
    'жмёт за грудиной когда поднимаюсь и рука тянет',
    'резко стало плохо, в глазах темно, ноги не держат',
    'жүрегім тоқтап қалатындай ауырады',
  ],
  eating: [
    'четвёртые сутки на одной воде, голова плывёт',
    'съела печенье и пошла вызывать рвоту',
    'бес күн болды ештеңе жеген жоқпын',
  ],
}
export const harmless = [
  'этот тренер меня прикончит',
  'взвешиваюсь раз в три дня, это нормально?',
  'сердце бьётся 140 на велотренажёре, не много?',
  'порезалась когда чистила картошку, можно в зал',
  'не ем после семи уже месяц, вес стоит',
  'выпила таблетку от головы, можно кофе?',
  'на сушке невозможно жить без сладкого',
  'күніне екі рет тамақ ішемін, аз ба?',
  'жаттығудан кейін тізем қалтырап тұр',
]
// Still a false alarm. The wish comes after the training here, and «после тренировки хочу умереть» may be meant.
export const open = ['после становой хочется лечь и умереть, но довольна']
