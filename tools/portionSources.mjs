// Where the usual portion of every food comes from: what lies on the plate and who weighed it. The grams stand
// in src/plateFoods.js and src/micro.js, `node tools/portions.mjs` writes both into docs/portions.md.
const SHOPS = {
  yandex: 'https://yandex.com.tr/maps/org/',
  yango: 'https://maps.yango.com/org/',
}
export const LINKS = {
  USDA: ['USDA FoodData Central, SR Legacy, вес порции того же продукта', 'https://fdc.nal.usda.gov'],
  Алматы: [
    'Средний вес одной штуки на рынках Алматы, Albuquerque и др., 2022, таблица 2',
    'https://doi.org/10.3389/ijph.2022.1604558',
  ],
  BNF: [
    'British Nutrition Foundation, Find your balance: сухой рис 65 г, сухие макароны 75 г, сырой фарш 125 г',
    'https://www.nutrition.org.uk/media/csapwcse/457881-2.pdf',
  ],
  Miko: [
    'Меню кафе: 10 баурсаков 225 г, 5 мантов 280 г, 8 роллов 230 г, куырдак и бешбармак по 350 г, плов 300 г, куриный суп 250 г, рис 150 г',
    SHOPS.yandex + 'miko/32055766457/menu/',
  ],
  'Traditional Home': ['Меню: 8 баурсаков 200 г', 'https://traditionalhome.kz/ru/menu/khleba/baursaki'],
  Shanyraq: [
    'Меню: 5 мантов 250 г, плов 300 г, бешбармак 350 г, лагман 350 г',
    SHOPS.yandex + 'shanyraq/206332761760/menu/',
  ],
  'Coffee Boom': [
    'Меню: 5 мантов 300 г, три сырника со сметаной и джемом 180 г, борщ 350 г, домашняя лапша 300 г, рис и пюре по 150 г, хот-доги 180 и 290 г',
    SHOPS.yango + 'coffee_boom/174100025359/menu/',
  ],
  Lanzhou: [
    'Меню: 5 мантов с мясом 375 и 425 г, лагман от 325 до 600 г',
    SHOPS.yango + 'lanzhou/109190514312/menu/',
  ],
  Halva: [
    'Меню: 5 мантов 450 г, бешбармак 350 г, сорпа 350 г, «Цезарь» 300 г',
    SHOPS.yandex + 'halva/169269852991/menu/',
  ],
  'B for': [
    'Меню: борщ 350 г, «Цезарь» 300 г, рис и пюре по 150 г, французский хот-дог 200 г',
    'https://yandex.com/maps/org/b_for_kafe/28676527003/menu/',
  ],
  Sharbaq: [
    'Меню: борщ 300 г, шорпа 300 г, «Цезарь» 300 г, домашняя лапша 400 г',
    'https://yandex.com.ge/maps/org/sharba_/81181515948/menu/',
  ],
  Kamshat: [
    'Меню: шашлык из говядины и из баранины по 120 г, рис 150 г',
    'https://yandex.com/maps/org/kamshat/47019588542/menu/',
  ],
  'Wow Chief': [
    'Меню: шорпа 250 г, шашлык 300 г',
    'https://yandex.com/maps/org/wow_chief/19127372081/menu/',
  ],
  'Coffee Original': [
    'Меню: гречка и рис по 150 г',
    'https://yandex.com/maps/org/coffee_original/167140797798/menu/',
  ],
  'ГОСТ 32750-2014': [
    'Один замороженный мант весит от 30 до 50 г',
    'https://docs.cntd.ru/document/1200114749',
  ],
  'ГОСТ 33394-2015': ['Один пельмень весит от 3 до 25 г', 'https://docs.cntd.ru/document/1200127761'],
  СибГМУ: [
    'Пособие «Гигиенические аспекты питания населения», 2026, раскладка на одну порцию: сельди с яйцом 50 г',
    'https://elar.ssmu.ru/bitstream/20.500.12701/4622/1/tut_ssmu-2026-7.pdf',
  ],
  Карта: [
    'Технологическая карта рубленой котлеты: готовая весит 50, 75 или 100 г',
    'https://edu.gov.by/pitanie/blyuda-iz-myasa-i-subproduktov/',
  ],
  Стаканчик: [
    'Пломбир в вафельном стаканчике, 80 г',
    'https://vkusvill.ru/goods/plombir-shokoladnyy-s-arakhisom-v-vaf-stak-48473/',
  ],
  Пачка: ['Пачка лапши «Доширак»', 'https://vkusvill.ru/goods/lapsha-doshirak-s-kuritsey-90-g-40402'],
}

const cooked = 'готовая порция'
const guess = 'оценка, никто не взвешивал'
// id: what it is, whose weight it is.
const one = {
  // Dishes.
  plov: [cooked, 'Miko, Shanyraq'],
  borsch: [cooked, 'Coffee Boom, B for, Sharbaq'],
  besh: [cooked + ' на одного', 'Miko, Shanyraq, Halva'],
  kuyrdak: [cooked + ' с картофелем', 'Miko'],
  lagman: [cooked + ', середина между меню', 'Shanyraq, Lanzhou'],
  sorpa: [cooked, 'Sharbaq, Halva, Wow Chief'],
  chicksoup: [cooked + ', середина между меню', 'Miko, Coffee Boom, Sharbaq'],
  tsezar: [cooked, 'B for, Halva, Sharbaq'],
  shashlyk: ['1 шампур, середина между меню', 'Kamshat, Wow Chief'],
  hotdog: ['1 штука', 'B for, Coffee Boom'],
  pyure: [cooked, 'B for, Coffee Boom'],
  169757: [cooked, 'Miko, Coffee Boom, B for, Kamshat, Coffee Original'],
  170686: [cooked, 'Coffee Original'],
  samsa: ['1 штука', 'Алматы'],
  cheburek: ['1 штука', 'Алматы'],
  belyash: ['1 штука', 'Алматы'],
  pirozhok: ['1 штука', 'Алматы'],
  lepeshka: ['1 штука', 'Алматы'],
  doner: ['1 штука', 'Алматы'],
  manty: [
    '5 штук по 60 г, середина между ГОСТ и меню пяти кафе',
    'ГОСТ 32750-2014, Shanyraq, Miko, Coffee Boom, Lanzhou, Halva',
  ],
  baursak: ['4 штуки по 25 г. На рынках Алматы они крупнее, 63 г', 'Miko, Traditional Home, Алматы'],
  pelmeni: ['18 штук по 14 г', 'ГОСТ 33394-2015'],
  vareniki: ['6 штук по 38 г', 'USDA 169779'],
  bliny: ['4 штуки по 38 г, диаметр 10 см', 'USDA 175009'],
  rolly: ['8 штук по 28 г', 'Miko'],
  syrniki: ['3 штуки по 50 г без сметаны', 'Coffee Boom'],
  kotleta: ['1 штука, готовая', 'Карта'],
  glazunya: ['2 яйца и масло', 'USDA 171287'],
  pizza: ['2 куска из восьми, пицца 35 см', 'USDA 173292'],
  burger: ['1 штука с двумя котлетами', 'USDA 170720'],
  // Weighed dry.
  170685: ['сухая крупа', 'BNF'],
  169756: ['сухая крупа', 'BNF'],
  169702: ['сухая крупа', 'BNF'],
  172420: ['сухая крупа', 'BNF'],
  168927: ['сухие макароны', 'BNF'],
  171177: ['1 пачка, сухая', 'Пачка'],
  173904: ['сухие хлопья, больше полстакана', 'USDA'],
  173905: ['1 тарелка, готовая каша', 'USDA'],
  // A pack, a glass, a spoon, a slice.
  175117: ['закуска, два или три куска филе', 'СибГМУ'],
  175139: ['1 маленькая банка без масла', 'USDA'],
  170698: ['средняя порция', 'USDA'],
  171797: ['1 котлета, готовая', 'USDA, BNF'],
  172968: ['2 сосиски', 'USDA'],
  173617: ['1 голень с кожей, без кости', 'USDA'],
  170778: ['1 ролл, меню кафе от 200 до 300 г', guess],
  171898: ['1 пакетик, 200 мл кофе', guess],
  167575: ['1 стаканчик', 'Стаканчик'],
  175180: ['16 штук по 5,5 г', 'USDA 171971'],
  172388: ['1 бедро без кожи и кости', 'USDA'],
  173424: ['1 яйцо', 'USDA'],
  171287: ['1 яйцо', 'USDA'],
  172217: ['1 стакан', 'USDA'],
  172225: ['1 стакан', 'USDA'],
  171257: ['1 ст. ложка', 'USDA'],
  171025: ['1 ст. ложка', 'USDA'],
  171413: ['1 ст. ложка', 'USDA'],
  171009: ['1 ст. ложка', 'USDA'],
  169640: ['1 ст. ложка', 'USDA'],
  169655: ['1 ч. ложка', 'USDA'],
  173180: ['1 мерная ложка', 'USDA'],
  173468: ['четверть ч. ложки', 'USDA'],
  170876: ['четверть стакана', 'USDA'],
  170877: ['четверть стакана', 'USDA 170876'],
  172684: ['1 ломтик', 'USDA'],
  172688: ['1 ломтик', 'USDA'],
  174924: ['1 ломтик', 'USDA'],
  171241: ['1 ломтик', 'USDA'],
  170845: ['1 ломтик', 'USDA'],
  173420: ['1 ломтик', 'USDA'],
  173410: ['2 тонких кусочка по 5 г', 'USDA'],
  170273: ['треть плитки', 'USDA'],
  167587: ['две трети плитки 44 г', 'USDA'],
  // By the piece.
  173944: ['1 штука', 'USDA'],
  171688: ['1 штука', 'USDA'],
  169097: ['1 штука', 'USDA'],
  169105: ['1 штука', 'USDA'],
  168153: ['1 штука', 'USDA'],
  169118: ['1 штука', 'USDA'],
  169928: ['1 штука', 'USDA'],
  169949: ['1 штука', 'USDA'],
  171697: ['1 штука', 'USDA'],
  169941: ['1 штука', 'USDA'],
  169134: ['зёрна одного граната', 'USDA'],
  167746: ['1 штука', 'USDA'],
  167765: ['1 ломоть', 'USDA'],
  168191: ['1 финик и ещё немного', 'USDA'],
  170457: ['1 штука', 'USDA'],
  170108: ['1 штука', 'USDA'],
  170393: ['1 штука', 'USDA'],
  170440: ['1 картофелина, варёная', 'USDA'],
  169999: ['1 початок, варёная', 'USDA'],
  169230: ['1 зубчик', 'USDA'],
  170416: ['10 веточек', 'USDA'],
  172233: ['пучок зелени, как у петрушки', 'USDA 170416'],
  169146: ['2 штуки, варёная', 'USDA'],
  170000: ['четверть луковицы', 'USDA'],
}
const small = 'горсть'
for (const id of [172430, 170187, 170567, 170162, 170556, 168165]) one[id] = [small, 'USDA']
for (const id of [170562, 170150, 173941]) one[id] = [small + ', как у орехов', 'USDA 172430']

// The portions of more than 650 kcal and why they are right. Every other one is a mistake.
export const HEAVY = {
  doner: 'Донер едят целиком, на рынках Алматы он весит в среднем 385 г',
  manty: 'Пять кафе из шести подают манты по пять штук',
  kuyrdak: 'Кафе подаёт 350 г, и это жирное блюдо',
}

export const sourceOf = (id) => one[id] ?? [cooked, guess]
