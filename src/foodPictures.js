import { inRussian } from './kazakhFoods.js'

// The words of a dish that tell what to draw. A dish with its own picture goes first and stands alone.
const DISHES = [
  [/суп|борщ|шорп|сорп|солянк|окрошк|бульон/, 'soup'],
  [/плов/, 'plov'],
  [/пицц/, 'pizza'],
  [/бургер/, 'burger'],
  [/шаурм|донер|сэндвич|бутерброд|тост/, 'sandwich'],
  [/салат(?! листов)|винегрет|оливье/, 'salad'],
  [/пельмен|мант|вареник|хинкал/, 'dumplings'],
  [/бешбармак|бесбармак|лагман|куырдак/, 'meal'],
  [/сырник|блин|(^|[^к])олад|торт|пирож|печенье|кекс|баурсак|самс|булк|булоч|круассан/, 'pastry'],
]
const FOODS = [
  [/творо|құрт/, 'curd'],
  [/сыр(?!о)|моцарелл|брынз|фет[аыу]/, 'cheese'],
  [/йогурт|сметан|балқаймақ/, 'yogurt'],
  [/молок|кефир|айран|кумыс|катык|қымыз|шұбат|ряженк/, 'milk'],
  [/яйц|яиц|яичн|омлет|глазунь/, 'egg'],
  [/овся|хлопь|мюсли|каш/, 'oats'],
  [/гречк|греч(?!еск)/, 'buckwheat'],
  [/рис(?![а-я]*к)|булгур|перлов|пшен|кускус|киноа/, 'rice'],
  [/макарон|паст[аыу]|спагетти|лапш/, 'pasta'],
  [/хлеб|лаваш|лепешк|мук[аиу]|тесто|шелпек/, 'bread'],
  [/лосос|семг|форел|горбуш/, 'salmon'],
  [/рыб|скумбри|сельд|селед|треск|минта|тунец|тунц|сардин|шпрот/, 'fish'],
  [/куриц|курин|кур[аы](?![а-я])|индейк|индюш|бедр|окороч|грудк/, 'chicken'],
  [/филе/, 'chicken'],
  [/говя|фарш|котлет|конин|казы|баран|свинин|печен[ьи]|стейк/, 'steak'],
  [/сосиск|колбас|ветчин|сардел|қарта/, 'sausage'],
  [/кревет/, 'shrimp'],
  [/картоф|картош|пюре|батат/, 'potato'],
  [/морков/, 'carrot'],
  [/броккол/, 'broccoli'],
  [/капуст/, 'cabbage'],
  [/шпинат|зелен|петруш|укроп|салат листов/, 'leaves'],
  [/(^|[^й])огур|кабач|цукини/, 'cucumber'],
  [/баклажан/, 'eggplant'],
  [/кукуруз/, 'corn'],
  [/лук(?![а-я])|чеснок/, 'onion'],
  [/майонез|соус|кетчуп|горчиц/, 'sauce'],
  [/финик/, 'dates'],
  [/сахар/, 'sugar'],
  [/помидор|томат/, 'tomato'],
  [/перец|перц/, 'pepper'],
  [/свекл|редис/, 'beet'],
  [/тыкв(?!ы)|тыквен/, 'pumpkin'],
  [/гриб|шампиньон/, 'mushroom'],
  [/банан/, 'banana'],
  [/апельсин|мандарин|лимон|грейпфрут|хурм|курага|кураг|абрикос|персик/, 'orange'],
  // Butter and cream are no plums.
  [/виноград|изюм|слив(?!оч|к)|чернослив/, 'grapes'],
  [/ягод|клубник|вишн|черешн|малин|смородин|черник/, 'berries'],
  [/киви/, 'kiwi'],
  [/дын|арбуз/, 'melon'],
  [/яблок|груш|фрукт|гранат/, 'apple'],
  [/чечевиц|горо[хш]/, 'lentils'],
  [/фасол|нут(?![а-я]*л)|бобы/, 'beans'],
  [/тофу|соев/, 'tofu'],
  [/семечки тыквы|тыквенные семечки/, 'pumpkinSeeds'],
  [/семеч|кунжут/, 'seeds'],
  [/орех|арахис|миндал|кешью|фундук/, 'nuts'],
  [/протеин|гейнер|коктейл|смузи/, 'shake'],
  [/кофе|капучино|латте|ча[йя](?![а-я])/, 'coffee'],
  [/сок(?![а-я])|компот|морс|шырын/, 'juice'],
  [/вод[аыу](?![а-я])/, 'water'],
  [/шоколад|конфет|какао/, 'chocolate'],
  [/мед(?![а-я])|варень|джем/, 'honey'],
  [/масло растит|масло олив|масло подсол|оливков/, 'oil'],
  [/масл/, 'butter'],
  [/сол[ьи](?![а-я])/, 'salt'],
]

// What to draw for a name: "Рыба с картофелем" is a fish and a potato, in this order. Kazakh names are read
// in Russian first. Only food without a Russian word in kazakhFoods.js has its own word above.
export function picturesOf(name) {
  const plain = inRussian(name)
  const dish = DISHES.find(([words]) => words.test(plain))
  if (dish) return [dish[1]]
  // "Мясо" alone is beef, but not in "мясо индейки".
  const meat = /мяс/
  const found = FOODS.map(([words, of]) => [plain.search(words), of])
    .filter(([at]) => at >= 0)
    .sort((a, b) => a[0] - b[0])
    // One word gives one picture: "семечки тыквы" are not a pumpkin.
    .filter(([at], i, all) => i === 0 || at !== all[i - 1][0])
    .map(([, of]) => of)
  if (meat.test(plain) && !found.some((of) => ['chicken', 'steak', 'sausage'].includes(of)))
    found.unshift('steak')
  return found.length ? [...new Set(found)] : ['meal']
}
