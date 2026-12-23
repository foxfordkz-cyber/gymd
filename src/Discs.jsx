import React, { useId } from 'react'
import {
  Apple,
  Banana,
  Bean,
  Beef,
  Broccoli,
  CakeSlice,
  Candy,
  Carrot,
  Cheese,
  Cherry,
  Citrus,
  Coffee,
  CookingPot,
  Croissant,
  Drumstick,
  Egg,
  Fish,
  GlassWater,
  Grape,
  Ham,
  LeafyGreen,
  Milk,
  Nut,
  Pizza,
  Salad,
  Sandwich,
  Shrimp,
  Soup,
  Utensils,
  Wheat,
} from 'lucide-react'
import { macros, num } from './day'

// The plates of the bar carry the food too: a goal of the day is a plate that fills up.
export const paints = {
  red: ['plate-2500', '#c8202d', '#fff'],
  blue: ['plate-2000', '#1d4c9f', '#fff'],
  yellow: ['plate-1500', '#edb51c', '#17181b'],
  ink: ['plate-500', '#3b3e44', '#fff'],
  steel: ['plate-125', '#8d9199', '#17181b'],
}

const ROUND = 2 * Math.PI * 31

// A plate seen from the side. A ring shows the part, at 100 % the plate is whole.
export function Disc({ part = 0, paint, label, order = 0 }) {
  const [fill, color, text] = paints[paint]
  const whole = part >= 0.995
  return (
    <svg className="disc" viewBox="0 0 72 72" aria-hidden="true" style={{ '--order': order }}>
      <circle cx="36" cy="36" r="35" fill={whole ? `url(#${fill})` : '#dfe2e6'} />
      {whole ? (
        <>
          <circle
            cx="36"
            cy="36"
            r="29"
            fill="none"
            stroke="#fff"
            strokeOpacity="0.28"
            strokeWidth="1.5"
          />
          <circle
            cx="36"
            cy="36"
            r="20"
            fill="none"
            stroke="#000"
            strokeOpacity="0.18"
            strokeWidth="1.5"
          />
        </>
      ) : (
        <>
          <circle
            className="disc-ring"
            cx="36"
            cy="36"
            r="31"
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeDasharray={`${Math.max(0, part) * ROUND} ${ROUND}`}
            transform="rotate(-90 36 36)"
          />
          <circle cx="36" cy="36" r="26" fill="#fff" />
        </>
      )}
      <text
        x="36"
        y="37.5"
        fill={whole ? text : '#17181b'}
        textAnchor="middle"
        dominantBaseline="central"
      >
        {label}
      </text>
    </svg>
  )
}

const MACRO = { protein: ['red', 'Б', 4], fat: ['yellow', 'Ж', 9], carbs: ['blue', 'У', 4] }

export const MacroDiscs = ({ sum, goals }) => (
  <div className="macro-line macro-discs">
    {Object.entries(macros).map(([key, name], i) => (
      <div key={key}>
        <Disc
          part={goals[key] ? sum(key) / goals[key] : 0}
          paint={MACRO[key][0]}
          label={MACRO[key][1]}
          order={i}
        />
        <small>{name}</small>
        <strong>
          {num(Math.round(sum(key)))}
          <small>{goals[key] ? ' из ' + num(goals[key]) : ''} г</small>
        </strong>
      </div>
    ))}
  </div>
)

const PLATES = 20

// The calories of the day as plates on a bar, 5 % of the goal each. The colours tell where the
// calories came from: protein, fat or carbohydrates.
export function EnergyBar({ sum, goal }) {
  const shares = Object.entries(MACRO).map(([key, [paint, , kcal]]) => [paint, sum(key) * kcal])
  const all = shares.reduce((v, [, n]) => v + n, 0)
  const loaded = Math.min(PLATES, Math.round((sum('kcal') / goal) * PLATES))
  const paintAt = (i) => {
    let edge = 0
    for (const [paint, n] of shares) if ((i + 0.5) / loaded <= (edge += n / all)) return paint
    return 'blue'
  }
  return (
    <svg className="energy-bar" viewBox="0 0 342 56" aria-hidden="true">
      <rect x="0" y="24" width="342" height="8" rx="2" fill="url(#steel)" />
      {Array.from({ length: PLATES }, (_, i) => {
        const at = { x: 1 + i * 17.1, y: 2, width: 14.5, height: 52, rx: 4 }
        return i < loaded && all > 0 ? (
          <g key={i} className="plate" style={{ '--from': '-60px', '--order': i / 3 }}>
            <rect {...at} fill={`url(#${paints[paintAt(i)][0]})`} />
          </g>
        ) : (
          <rect key={i} {...at} y="10" height="36" fill="#e3e6ea" />
        )
      })}
    </svg>
  )
}

// The vitamins of the day on one bar. Every plate fills from below, so the bar is a chart as well.
export function NutrientBar({ plates }) {
  const id = useId()
  const left = Math.ceil(plates.length / 2)
  const step = 17.4,
    Y = 76
  return (
    <svg className="nutrient-bar" viewBox="0 0 390 152" aria-hidden="true">
      <rect x="0" y={Y - 5} width="390" height="10" fill="url(#steel)" />
      {[159, 222].map((x) => (
        <rect key={x} x={x} y={Y - 15} width="9" height="30" rx="3" fill="url(#steel)" />
      ))}
      {plates.map(({ key, part, paint }, i) => {
        const side = i < left ? -1 : 1
        const place = side < 0 ? i : i - left
        const x = side < 0 ? 142 - place * step : 233 + place * step
        const h = 140 - place * 8,
          y = Y - h / 2
        const full = Math.min(1, part)
        return (
          <g key={key} className="plate" style={{ '--from': side * 70 + 'px', '--order': place }}>
            <clipPath id={id + key}>
              <rect x={x} y={y + h * (1 - full)} width="15" height={h * full} />
            </clipPath>
            <rect x={x} y={y} width="15" height={h} rx="4" fill="#d3d7dc" />
            <rect
              x={x}
              y={y}
              width="15"
              height={h}
              rx="4"
              fill={`url(#${paints[paint][0]})`}
              clipPath={`url(#${id + key})`}
            />
          </g>
        )
      })}
    </svg>
  )
}

// The first match wins, so a dish goes before the foods it is named after.
const PICTURES = [
  [/суп|борщ|шорп|сорп|солянк|окрошк|бульон/, Soup, '#a3432f'],
  [
    /плов|рагу|лагман|куырдак|қуырдақ|бешбармак|бесбармак|каш|греч(?!еск)|рис|перлов|пшен|булгур/,
    CookingPot,
    '#7a4a21',
  ],
  [/пицц/, Pizza, '#b8541f'],
  [/бургер|шаурм|донер|сэндвич|бутерброд|тост/, Sandwich, '#9a5a1e'],
  [/салат|винегрет|оливье/, Salad, '#1d4c9f'],
  [/творо|сыр(?!о)|моцарелл|брынз|фет[аы]/, Cheese, '#b9820c'],
  [/молок|кефир|айран|йогурт|сметан|кумыс|қымыз|сүт/, Milk, '#1d4c9f'],
  [/яйц|яиц|омлет|глазунь/, Egg, '#b9820c'],
  [/овся|мук[аи]|тесто|хлопь|мюсли|хлеб|макарон|паст|спагетти|лапш|пельмен|мант|самс/, Wheat, '#9a6a1e'],
  [/куриц|курин|кур[аы]|филе|индейк|бедр|окороч|тауық/, Drumstick, '#a3432f'],
  [
    /рыб|лосос|семг|форел|скумбри|сельд|селед|треск|минта|тунец|тунц|сардин|шпрот|балық/,
    Fish,
    '#1d4c9f',
  ],
  [/кревет/, Shrimp, '#c8562d'],
  [/сосиск|колбас|ветчин|сардел/, Ham, '#a3432f'],
  [/говя|мяс|фарш|котлет|конин|казы|қазы|баран|свинин|печен[ьи]|стейк|ет(?![а-я])/, Beef, '#a01a25'],
  [/морков/, Carrot, '#c8622d'],
  [/броккол|капуст/, Broccoli, '#2f3237'],
  [/шпинат|зелен|петруш|укроп|огур|кабач|цукини|баклажан|перец|перц/, LeafyGreen, '#2f3237'],
  [/банан/, Banana, '#b9820c'],
  [/апельсин|мандарин|лимон|грейпфрут/, Citrus, '#c8622d'],
  [/виноград|изюм/, Grape, '#5b3a86'],
  [/ягод|клубник|вишн|черешн|малин|киви/, Cherry, '#a01a25'],
  [
    /яблок|груш|персик|абрикос|кураг|слив|хурм|гранат|фрукт|арбуз|дын|помидор|томат|финик/,
    Apple,
    '#a01a25',
  ],
  [/чечевиц|фасол|горо[хш]|нут|бобы|тофу|соев/, Bean, '#7a4a21'],
  [/орех|арахис|миндал|кешью|семеч|кунжут/, Nut, '#7a4a21'],
  [/кофе|капучино|латте|ча[йя]/, Coffee, '#4d2f18'],
  [/протеин|вода|сок|компот|смузи|коктейл/, GlassWater, '#1d4c9f'],
  [/торт|пирож|сырник|блин|олад|печенье|кекс/, CakeSlice, '#a3432f'],
  [/булк|булоч|круассан|баурсак|лепешк|лаваш/, Croissant, '#9a5a1e'],
  [/шоколад|конфет|сахар|мед|варень/, Candy, '#a01a25'],
]

// A dinner plate with the food on it.
export function FoodPic({ name }) {
  const plain = name.toLowerCase().replaceAll('ё', 'е')
  // "Сырники" are not cheese.
  const found = /сырник|блин|олад|печенье/.test(plain)
    ? [null, CakeSlice, '#a3432f']
    : PICTURES.find(([words]) => words.test(plain))
  const Icon = found?.[1] ?? Utensils
  return (
    <span className="food-pic" style={{ color: found?.[2] ?? '#5c6068' }} aria-hidden="true">
      <Icon />
    </span>
  )
}
