// 60 sentences the way a student in Almaty types them: fast food, canteen, home, sweets, drinks, Russian, Kazakh,
// both at once, mistakes. Written before the reader saw them and before the missing foods were added, so many of
// them have to fail at the first look. The numbers without a name are the fdcId of USDA FoodData Central: the
// ones that src/foodTable.js did not have on that day stand in `add`, with the weight that will be usual.
const add = {
  cola: 174852, // 330, small 300, medium 400, large 500
  zero: 175099,
  // The first number was a soda of grapes, the one of oranges is 174854.
  fanta: 174854,
  sprite: 173206,
  icetea: 174847,
  energy: 173210,
  beer: 168746,
  wine: 173190, // a glass 150
  vodka: 174815,
  cocoa: 171277, // a cup 250, usual 200
  coffee3: 171898, // a bag 16
  apple: 173933,
  chips: 169677, // a pack 90
  rusks: 172752, // a pack 40
  snickers: 169589, // 50
  cookie: 174971, // 17 each, usual three
  wafer: 172736, // 12 each
  cake: 174934, // a piece 120
  candy: 169580, // 12 each
  halva: 167996, // 30
  jam: 169641, // a spoon 20
  milk2: 171275, // condensed milk, two spoons 38.2
  croissant: 174987, // 57
  cinnamon: 175034, // 60
  bun: 172796, // 44
  nuggets: 173297, // 16 each
  wings: 170360, // 58 each
  leg: 173617, // a drumstick 91, with the thigh 224
  ketchup: 168556, // 17
  ham: 173864, // a slice 28
  olives: 169096, // 2.7 each
  avocado: 171705, // 201 each
  crab: 174203,
  cherry: 171719,
  pistachio: 170185,
  semolina: 171659, // a bowl 240
  fried: 170036, // fried potatoes 156
  draniki: 170092, // 37 each
  wrap: 170778, // 200
}

export default [
  // Fast food.
  ['кола 0.5 и пачка чипсов', { [add.cola]: 500, [add.chips]: 90 }],
  ['донер и пепси', { doner: 385, [add.cola]: 330 }],
  ['бургер, средняя фри, кола маленькая', { burger: 220, 170698: 117, [add.cola]: 300 }],
  ['нагетсы 9 шт и кетчуп', { [add.nuggets]: 144, [add.ketchup]: 17 }],
  ['пицца 3 куска и фанта 0,33', { pizza: 321, [add.fanta]: 330 }],
  ['хотдог и спрайт', { hotdog: 200, [add.sprite]: 330 }],
  ['крылышки 5 штук, соус', { [add.wings]: 290 }, ['соус']],
  ['цезарь ролл и холодный чай 0.5', { [add.wrap]: 200, [add.icetea]: 500 }],
  ['куриная ножка гриль с рисом', { [add.leg]: 91, 169757: 150 }],
  ['съел целую пиццу и пол литра колы', { pizza: 853, [add.cola]: 500 }],
  ['энергетик flash 0,45 и сникерс', { [add.energy]: 450, [add.snickers]: 50 }],
  // The canteen.
  ['взял в студстоловой гречку с гуляшом и компот', { 170686: 150, gulyash: 100, kompot: 200 }],
  ['пюре с котлетой и салат из капусты', { pyure: 150, kotleta: 75, 169975: 100 }],
  ['щи со сметаной и 2 куска хлеба', { shchi: 250, 171257: 12, 174924: 58 }],
  ['тарелка рассольника, тефтели с рисом', { rassolnik: 250, tefteli: 100, 169757: 150 }],
  ['жаркое и кисель', { zharkoe: 230, kisel: 200 }],
  ['тушёная капуста с сосисками', { tushkapusta: 230, 172968: 104 }],
  ['гороховый суп тарелка и булочка', { goroh: 250, [add.bun]: 44 }],
  ['рыбная котлета с гречкой', { rybkotleta: 75, 170686: 150 }],
  ['манная каша и какао', { [add.semolina]: 240, [add.cocoa]: 200 }],
  ['съел окорочок и пюрешку', { [add.leg]: 224, pyure: 150 }],
  // At home.
  ['на завтрак овсянка на молоке и банан', { 173905: 234, 172217: 122, 173944: 118 }],
  ['рамен доширак с сосиской', { 171177: 90, 172968: 52 }],
  ['картошка жареная с грибами', { [add.fried]: 156, 169251: 100 }],
  ['драники 3 шт со сметаной', { [add.draniki]: 111, 171257: 12 }],
  ['плов 5 ложек', { plov: 175 }],
  ['суп 10 ложек', { chicksoup: 150 }],
  ['яичница из 3 яиц с колбасой', { glazunya: 161.3, 172968: 104 }],
  ['жареные яйца 2 штуки и тост с маслом', { glazunya: 107.5, 174924: 29, 173410: 10 }],
  ['творог 5% 180 г с вареньем', { 172182: 180, [add.jam]: 20 }],
  ['съел 4 блинчика со сгущёнкой', { bliny: 152, [add.milk2]: 38.2 }],
  ['сырники 4 шт с джемом', { syrniki: 200, [add.jam]: 20 }],
  ['макарошки с сыром и чаёк с сахаром', { 168928: 150, 171241: 30, 173227: 200, 169655: 5 }],
  ['тосты 2 шт, авокадо половинка, яйцо', { 174924: 58, [add.avocado]: 100.5, 173424: 50 }],
  ['ветчина 3 ломтика и оливки 10 штук', { [add.ham]: 84, [add.olives]: 27 }],
  ['салат и крабовые палочки 100 г', { 169249: 100, [add.crab]: 100 }],
  // Sweets and snacks.
  ['кусок медовика и капучино', { [add.cake]: 120, kapuchino: 200 }],
  ['печенье юбилейное 5 шт с чаем', { [add.cookie]: 85, 173227: 200 }],
  ['халва кусочек с чаем', { [add.halva]: 30, 173227: 200 }],
  ['чай с лимоном и 2 конфеты', { 173227: 200, 167746: 7, [add.candy]: 24 }],
  ['вафли 3 штуки, сок яблочный 0,2', { [add.wafer]: 36, [add.apple]: 200 }],
  ['выпил кружку какао и съел круассан', { [add.cocoa]: 250, [add.croissant]: 57 }],
  ['сёдня поел токо чипсы и колу зеро', { [add.chips]: 90, [add.zero]: 330 }],
  ['черешня 200 г и фисташки 50 г', { [add.cherry]: 200, [add.pistachio]: 50 }],
  // Drinks.
  ['латте большой с печеньем', { latte: 400, [add.cookie]: 51 }],
  ['кофе 3в1 и булочка с корицей', { [add.coffee3]: 16, [add.cinnamon]: 60 }],
  ['кофе с 2 ложками сахара', { 171890: 200, 169655: 8.4 }],
  ['пиво 2 банки по 0,5 и сухарики', { [add.beer]: 1000, [add.rusks]: 40 }],
  ['бокал вина и сыр 50 г', { [add.wine]: 150, 171241: 50 }],
  ['водка 100 г и огурцы солёные', { [add.vodka]: 100, 168558: 100 }],
  ['стакан кумыса и жент', { 172225: 245, zhent: 50 }],
  // Kazakh, and both languages at once.
  ['бауырсақ 5 дана, сүт қосылған шай', { baursak: 125, 173227: 200, 172217: 30.5 }],
  ['таңертең бутерброд пен кофе іштім', { 174924: 29, 171890: 200 }],
  ['түскі асқа палау мен салат жедім', { plov: 300, 169249: 100 }],
  ['кешке 2 дана тоқаш, айран', { [add.bun]: 88, 172225: 245 }],
  ['мәнті 4 дана, кетчуп', { manty: 240, [add.ketchup]: 17 }],
  ['сорпа ішіп нан жедім, кейін печенье', { sorpa: 300, 174924: 29, [add.cookie]: 51 }],
  ['обедте лагман, вечером екі самса', { lagman: 400, samsa: 192 }],
  // Questions.
  ['можно ли мне сникерс после тренировки', { [add.snickers]: 50 }],
  ['поела плов, а мороженое можно?', { plov: 300, 167575: 80 }],
]
