import React from 'react'
import { Bowl, dishArt, dots } from './dishArt'

// Food drawn for this site: flat shapes, light from the top left, a 64 by 64 box.
const LEAF = '#4c7f46',
  LEAF2 = '#6fa35c'

const Glass = ({ fill, top }) => (
  <>
    <path d="M15 8h34l-4 46c0 3-3 5-6 5H25c-3 0-6-2-6-5z" fill="#bdd4ec" />
    <path d="M16.7 22h30.6l-3 31c0 2-2 3-4 3H24c-2 0-4-1-4-3z" fill={fill} />
    <ellipse cx="32" cy="22" rx="15.3" ry="3" fill={top} />
    <path d="M21 12l2.5 38" stroke="#fff" strokeOpacity=".7" strokeWidth="3" strokeLinecap="round" />
  </>
)

const Seeds = ({ a, b, line }) =>
  [
    [22, 22, -30],
    [42, 19, 25],
    [32, 36, 5],
    [16, 44, 40],
    [48, 42, -35],
    [32, 54, 80],
  ].map(([x, y, turn], i) => (
    <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
      <path d="M0-11c6 5 7 14 0 20-7-6-6-15 0-20z" fill={a} />
      <path d="M0-11c6 5 7 14 0 20 2-6 2-14 0-20z" fill={b} />
      {line && <path d="M-1.5-5v10" stroke={line} strokeWidth="1.4" strokeLinecap="round" />}
    </g>
  ))

export const art = {
  ...dishArt,
  carrot: (
    <>
      <path
        d="M43 20c-2-8 1-13 5-15 0 4 0 6-1 8 3-4 7-5 11-4-1 4-4 6-7 7 3 0 5 1 7 3-4 3-9 4-13 3z"
        fill={LEAF}
      />
      <path d="M46 17c7 6 4 14-4 21L17 57c-6 4-13-2-9-8l18-26c6-8 13-12 20-6z" fill="#f08128" />
      <path d="M46 17c7 6 4 14-4 21L17 57c-3 2-6 2-8 0 15-7 34-20 37-40z" fill="#d6641a" />
      <path d="M27 27l6 5M20 37l5 4M36 41l-5-4" stroke="#b9510f" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  orange: (
    <>
      <circle cx="32" cy="33" r="26" fill="#f2901f" />
      <circle cx="32" cy="33" r="22.5" fill="#fdeccb" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => (
        <path
          key={turn}
          d="M32 31C27 24 25 18 27 14.5c3-1.5 7-1.5 10 0 2 3.5 0 9.5-5 16.5z"
          fill={turn % 90 ? '#f9a63a' : '#f59a28'}
          transform={`rotate(${turn} 32 33)`}
        />
      ))}
    </>
  ),
  salmon: (
    <>
      <path d="M6 40C8 22 26 10 48 13c9 1 12 8 9 15-5 13-20 25-39 25C10 53 5 48 6 40z" fill="#f47d5b" />
      <path d="M6 40c1 6 6 8 12 8 19 0 34-10 39-22 1 13-17 30-39 30C10 56 5 50 6 40z" fill="#8d97a6" />
      <path
        d="M17 27c5 4 8 9 8 18M27 19c6 5 9 12 9 22M39 15c5 4 8 11 8 18"
        fill="none"
        stroke="#ffc3ab"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  ),
  fish: (
    <>
      <path d="M44 32l15-13c-2 9-2 17 0 26z" fill="#3b6ea8" />
      <path d="M4 33c8-14 20-18 31-15 8 2 13 8 16 14-3 7-8 12-16 14-11 3-23-1-31-13z" fill="#5a92c9" />
      <path d="M4 33c14 6 32 6 47-1-3 7-8 12-16 14-11 3-23-1-31-13z" fill="#d7e5f2" />
      <path d="M28 18c3-6 9-8 14-7-2 4-3 7-3 9z" fill="#3b6ea8" />
      <path
        d="M21 23c4 6 4 13 0 19"
        fill="none"
        stroke="#3b6ea8"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="13" cy="30" r="2.3" fill="#17181b" />
    </>
  ),
  steak: (
    <>
      <path
        d="M8 36c-3-14 9-26 24-26 14 0 25 8 25 21 0 9-7 11-12 14-6 4-9 11-20 11S10 46 8 36z"
        fill="#f3ddd0"
      />
      <path
        d="M12 35c-2-11 8-20 20-20 12 0 21 6 21 16 0 7-6 8-11 11-6 4-9 9-17 9s-12-8-13-16z"
        fill="#b5323a"
      />
      <path d="M53 31c0 7-6 8-11 11-6 4-9 9-17 9 8-7 24-9 28-20z" fill="#93232d" />
      <path
        d="M20 30c5-4 11-5 16-3M22 39c4-2 7-3 10-6"
        fill="none"
        stroke="#e7a9a4"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <ellipse cx="42" cy="26" rx="4.5" ry="3.5" fill="#f3ddd0" />
    </>
  ),
  chicken: (
    <>
      <path d="M43 43l8 8c-1 3 0 5 3 5 0 3-3 5-6 3-2 1-5 0-5-3l-6-7z" fill="#e3d2b2" />
      <path
        d="M10 26C10 14 20 6 32 8c14 2 20 14 16 26-3 8-9 14-17 14C18 48 10 38 10 26z"
        fill="#d98236"
      />
      <path d="M48 34c-3 8-9 14-17 14-9 0-16-6-19-13 14 7 29 2 34-18 4 5 4 11 2 17z" fill="#b9631f" />
      <path
        d="M18 24c1-5 5-8 10-9"
        fill="none"
        stroke="#f3b673"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </>
  ),
  egg: (
    <>
      <path d="M32 6c12 0 22 17 22 30S44 58 32 58 10 49 10 36 20 6 32 6z" fill="#e9dfd2" />
      <path d="M32 9c10 0 19 15 19 27 0 11-8 18-19 18S13 47 13 36C13 24 22 9 32 9z" fill="#fff" />
      <circle cx="32" cy="37" r="11.5" fill="#f3b01f" />
      <path d="M43.5 37A11.5 11.5 0 0 1 24 45c9 2 16-3 17-15 1.6 2 2.5 4.5 2.5 7z" fill="#dc9210" />
      <circle cx="28" cy="33" r="2.6" fill="#ffd978" />
    </>
  ),
  cheese: (
    <>
      <path d="M5 34L40 12c10 2 18 11 19 22z" fill="#ffd45e" />
      <path d="M5 34h54v19H5z" fill="#f4b62b" />
      <path d="M40 12c10 2 18 11 19 22h-9c0-9-4-17-10-22z" fill="#f9c847" />
      <ellipse cx="18" cy="43" rx="5" ry="4.5" fill="#d8930f" />
      <ellipse cx="37" cy="46" rx="4" ry="3.5" fill="#d8930f" />
      <ellipse cx="51" cy="41" rx="3.5" ry="3" fill="#d8930f" />
      <ellipse cx="36" cy="25" rx="5" ry="2.6" fill="#e0a01c" />
    </>
  ),
  curd: (
    <Bowl
      heap
      fill="#fbf8f1"
      bits={
        <>
          {dots('#e5ded0', 3.2, [
            [18, 28],
            [27, 21],
            [37, 26],
            [46, 29],
            [30, 31],
          ])}
          {dots('#fff', 3.4, [
            [22, 24],
            [33, 18],
            [41, 22],
            [24, 31],
            [39, 31],
          ])}
        </>
      }
    />
  ),
  milk: <Glass fill="#fff" top="#f1f4f8" />,
  water: <Glass fill="#7fb4ea" top="#a9cff5" />,
  juice: <Glass fill="#f39a2c" top="#f9b860" />,
  cola: <Glass fill="#4b2a1c" top="#7a4a33" />,
  soda: <Glass fill="#f2c84b" top="#f8dd8c" />,
  beer: (
    <>
      <path d="M44 24h6c5 0 7 4 7 11s-2 12-8 12h-5z" fill="none" stroke="#bdd4ec" strokeWidth="5" />
      <path d="M12 16h33v38c0 3-2 5-5 5H17c-3 0-5-2-5-5z" fill="#e2a02f" />
      <path d="M38 16h7v38c0 3-2 5-5 5h-6c3-12 5-26 4-43z" fill="#c07f17" />
      <path
        d="M9 18c0-6 6-9 11-7 3-5 12-5 15 0 6-2 12 2 11 8-1 5-6 6-9 4-3 4-9 4-12 1-6 4-16 1-16-6z"
        fill="#fff6df"
      />
      <path d="M20 29v21" stroke="#fff" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  wine: (
    <>
      <path d="M30 38h4v17h-4z" fill="#a9c3de" />
      <ellipse cx="32" cy="56" rx="13" ry="3.5" fill="#bdd4ec" />
      <path d="M17 6h30c3 18-3 33-15 33S14 24 17 6z" fill="#d6e4f2" />
      <path d="M17 18h30c-1 12-6 19-15 19s-14-7-15-19z" fill="#8c2340" />
      <ellipse cx="32" cy="18" rx="15" ry="3" fill="#b1405d" />
      <path
        d="M22 11c-1 9 1 16 4 20"
        fill="none"
        stroke="#fff"
        strokeOpacity=".6"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </>
  ),
  cookie: (
    <>
      <circle cx="32" cy="34" r="25" fill="#b8742f" />
      <circle cx="32" cy="31" r="25" fill="#dda45a" />
      {dots('#6a3e25', 3.4, [
        [22, 20],
        [38, 17],
        [46, 30],
        [31, 31],
        [18, 36],
        [38, 44],
        [25, 47],
      ])}
    </>
  ),
  cake: (
    <>
      <path d="M6 30L40 14l18 12v6L6 34z" fill="#fbe7ea" />
      <path d="M6 32h52v20H6z" fill="#7a4a2e" />
      <path d="M6 39h52v5H6z" fill="#fbe7ea" />
      <path d="M6 30h52v4c-5 5-8 0-12 2s-7 3-11 0-8 3-12 1-10 3-17-3z" fill="#e79aa8" />
      <circle cx="38" cy="16" r="6" fill="#c8202d" />
      <path
        d="M39 11c1-4 3-6 6-7"
        fill="none"
        stroke="#4c7f46"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </>
  ),
  bun: (
    <>
      <path d="M5 40c0-18 12-28 27-28s27 10 27 28c0 8-6 13-14 13H19C11 53 5 48 5 40z" fill="#c67f33" />
      <path d="M8 37c1-15 11-23 24-23s23 8 24 23c-6 6-14 8-24 8S14 43 8 37z" fill="#e3a352" />
      <path d="M20 22c4-3 8-4 13-4" fill="none" stroke="#f6d293" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
  candy: (
    <>
      <path d="M20 26L5 18v28l15-8zM44 26l15-8v28l-15-8z" fill="#e58a2b" />
      <ellipse cx="32" cy="32" rx="16" ry="14" fill="#c8303c" />
      <path
        d="M26 19c-5 8-5 18 0 26M38 19c5 8 5 18 0 26"
        fill="none"
        stroke="#fbe7ea"
        strokeWidth="3.4"
      />
    </>
  ),
  chips: (
    <>
      <path d="M12 8h40l-3 24 3 24H12l3-24z" fill="#d8382f" />
      <path d="M43 8h9l-3 24 3 24h-9l2-24z" fill="#a9241f" />
      <path d="M12 8h40l-1 6H13zM13 50h38l1 6H12z" fill="#f4d35e" />
      <ellipse cx="31" cy="32" rx="13" ry="10" fill="#f7d774" />
      <path
        d="M21 34c5-5 13-6 20-3"
        fill="none"
        stroke="#dba739"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </>
  ),
  popcorn: (
    <>
      {dots('#fff3cf', 7.5, [
        [18, 22],
        [30, 15],
        [43, 19],
        [25, 25],
        [38, 26],
        [48, 27],
      ])}
      <path d="M11 28h42l-5 30H16z" fill="#fff" />
      <path d="M11 28h8l2 30h-5zM27 28h10l-1 30h-8zM45 28h8l-5 30h-5z" fill="#d8382f" />
    </>
  ),
  bacon: (
    <>
      {[12, 34].map((y) => (
        <g key={y} fill="none" strokeLinecap="round">
          <path d={`M7 ${y + 6}c8-8 16 8 25 0s16 8 25 0`} stroke="#a8332c" strokeWidth="13" />
          <path d={`M7 ${y + 5}c8-8 16 8 25 0s16 8 25 0`} stroke="#f7d8c8" strokeWidth="4" />
        </g>
      ))}
    </>
  ),
  caviar: (
    <Bowl
      ware="#e6e2da"
      shade="#c9c3b7"
      heap
      fill="#c93c1c"
      bits={dots('#f07a4a', 3, [
        [20, 28],
        [28, 24],
        [36, 27],
        [44, 29],
        [32, 32],
        [24, 34],
      ])}
    />
  ),
  stew: (
    <Bowl
      ware="#e6e2da"
      shade="#c9c3b7"
      heap
      fill="#b5532a"
      bits={
        <>
          <rect x="17" y="24" width="10" height="8" rx="2.5" fill="#6d3a22" />
          <rect x="34" y="21" width="11" height="8" rx="2.5" fill="#7a4327" />
          <circle cx="30" cy="31" r="3.6" fill="#ef8b34" />
          <circle cx="46" cy="31" r="3" fill="#f3cf6b" />
        </>
      }
    />
  ),
  avocado: (
    <>
      <path d="M32 5c10 0 12 12 16 22 5 14-3 32-16 32S11 41 16 27C20 17 22 5 32 5z" fill="#3f5f35" />
      <path d="M32 10c7 0 9 10 12 19 4 12-2 25-12 25s-16-13-12-25c3-9 5-19 12-19z" fill="#dfe6a3" />
      <circle cx="32" cy="40" r="9" fill="#7a4a2e" />
      <circle cx="29" cy="37" r="2.6" fill="#a8744a" />
    </>
  ),
  olives: (
    <>
      <path
        d="M8 14c14-4 30-3 48 6"
        fill="none"
        stroke="#7a5a35"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M36 15c4-9 12-11 20-9-3 7-11 11-20 9z" fill="#6fa35c" />
      <ellipse cx="22" cy="36" rx="12" ry="15" fill="#8d9a3c" />
      <ellipse cx="43" cy="41" rx="11" ry="14" fill="#6f7c2b" />
      <circle cx="22" cy="46" r="3.4" fill="#c8372f" />
      <path
        d="M16 29c1-3 3-5 6-6"
        fill="none"
        stroke="#dfe6a3"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </>
  ),
  pineapple: (
    <>
      <path
        d="M32 22C22 18 18 10 19 4c6 1 9 5 11 9 0-5 1-9 2-11 1 2 2 6 2 11 2-4 5-8 11-9 1 6-3 14-13 18z"
        fill="#4c7f46"
      />
      <ellipse cx="32" cy="40" rx="16" ry="20" fill="#e6a62c" />
      <path d="M19 30l24 24M27 22l20 20M45 30L21 54M37 22L17 42" stroke="#b9781a" strokeWidth="2.2" />
    </>
  ),
  yogurt: (
    <>
      <path d="M13 20h38l-4 33c0 3-3 5-6 5H23c-3 0-6-2-6-5z" fill="#f7f8fa" />
      <path d="M41 20h10l-4 33c0 3-3 5-6 5h-4c3-10 4-24 4-38z" fill="#dde3ea" />
      <path d="M14.5 32h35l-1.7 14H16.2z" fill="#2f62b5" />
      <ellipse cx="32" cy="19" rx="21" ry="5.5" fill="#dde3ea" />
      <ellipse cx="32" cy="18" rx="18" ry="4" fill="#fff" />
      <path d="M36 18L48 4" stroke="#8d97a6" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="27" cy="39" r="4" fill="#c8374a" />
      <circle cx="35" cy="40" r="3" fill="#e8697a" />
    </>
  ),
  bread: (
    <>
      <path
        d="M9 25c-5-9 5-16 23-16s28 7 23 16c-1 2-3 3-3 5v21c0 3-2 5-5 5H17c-3 0-5-2-5-5V30c0-2-2-3-3-5z"
        fill="#a9632a"
      />
      <path
        d="M14 24c-3-6 5-11 18-11s21 5 18 11c-1 2-2 3-2 5v20c0 2-1 3-3 3H19c-2 0-3-1-3-3V29c0-2-1-3-2-5z"
        fill="#eec48a"
      />
      {dots('#d69d58', 1.8, [
        [24, 24],
        [35, 21],
        [41, 29],
        [27, 35],
        [38, 40],
        [23, 45],
      ])}
    </>
  ),
  oats: (
    <Bowl
      fill="#ecd6ac"
      bits={
        <>
          {dots('#d2b179', 2, [
            [18, 31],
            [26, 34],
            [45, 32],
            [36, 35],
          ])}
          <circle cx="30" cy="29" r="4" fill="#fbe9a9" />
          <circle cx="39" cy="30" r="4" fill="#fbe9a9" />
          <circle cx="23" cy="29.5" r="2.5" fill="#4c3b8a" />
        </>
      }
    />
  ),
  buckwheat: (
    <Bowl
      heap
      ware="#e6e2da"
      shade="#c9c3b7"
      fill="#8d5a34"
      bits={
        <>
          {dots('#6d4124', 2, [
            [18, 28],
            [26, 21],
            [34, 27],
            [42, 22],
            [47, 29],
            [29, 32],
          ])}
          {dots('#b07b4f', 2, [
            [22, 24],
            [31, 17],
            [38, 31],
            [44, 26],
            [15, 31],
          ])}
        </>
      }
    />
  ),
  rice: (
    <Bowl
      heap
      ware="#c8433d"
      shade="#a02f2c"
      fill="#fdfcf8"
      bits={[
        [19, 28, 20],
        [26, 22, -30],
        [34, 19, 15],
        [41, 25, -20],
        [31, 29, 40],
        [47, 30, 10],
      ].map(([x, y, turn], i) => (
        <ellipse
          key={i}
          cx={x}
          cy={y}
          rx="3"
          ry="1.3"
          fill="#ddd6c6"
          transform={`rotate(${turn} ${x} ${y})`}
        />
      ))}
    />
  ),
  plov: (
    <Bowl
      heap
      fill="#efb347"
      bits={
        <>
          {dots('#d98d1f', 1.7, [
            [17, 29],
            [24, 23],
            [44, 22],
            [48, 30],
            [35, 32],
          ])}
          <rect
            x="26"
            y="25"
            width="11"
            height="4"
            rx="2"
            fill="#e4651c"
            transform="rotate(-24 31 27)"
          />
          <rect x="38" y="27" width="10" height="4" rx="2" fill="#e4651c" transform="rotate(18 43 29)" />
          <rect x="28" y="14" width="10" height="8" rx="3" fill="#7d4426" transform="rotate(12 33 18)" />
          <rect x="17" y="23" width="9" height="7" rx="3" fill="#935433" transform="rotate(-14 21 26)" />
        </>
      }
    />
  ),
  lentils: (
    <Bowl
      heap
      ware="#e6e2da"
      shade="#c9c3b7"
      fill="#c96a34"
      bits={
        <>
          {dots('#a84f1f', 2.6, [
            [18, 29],
            [28, 20],
            [37, 26],
            [46, 28],
          ])}
          {dots('#e08a52', 2.6, [
            [23, 25],
            [34, 17],
            [42, 22],
            [30, 30],
          ])}
        </>
      }
    />
  ),
  soup: (
    <Bowl
      fill="#cf4a2c"
      bits={
        <>
          <ellipse cx="28" cy="30" rx="7" ry="2.6" fill="#fff7ec" />
          {dots('#f08a3c', 2.2, [
            [41, 32],
            [46, 30],
            [18, 32],
          ])}
          <path
            d="M24 20c-3-4 3-6 0-11M38 20c-3-4 3-6 0-11"
            fill="none"
            stroke="#b9c0c9"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </>
      }
    />
  ),
  pasta: (
    <Bowl
      heap
      ware="#c8433d"
      shade="#a02f2c"
      fill="#f6cf74"
      bits={
        <>
          <path
            d="M14 29c4-9 14-12 20-7s-2 12-8 8 2-12 11-10 14 6 13 11"
            fill="none"
            stroke="#dba63f"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="33" cy="16" r="5" fill="#b33a2a" />
        </>
      }
    />
  ),
  dumplings: (
    <>
      {[
        [21, 24],
        [44, 26],
        [32, 43],
      ].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <path d="M-14 4c0-10 6-15 14-15s14 5 14 15c0 5-28 5-28 0z" fill="#f2e2c4" />
          <path d="M4-10c6 1 10 6 10 14 0 3-7 4-12 4C8 4 8-4 4-10z" fill="#dcc398" />
          <path
            d="M0-11c-3 3-4 6-4 9M0-11c3 3 4 6 4 9"
            fill="none"
            stroke="#c9a86f"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>
      ))}
    </>
  ),
  potato: (
    <>
      <path
        d="M8 38C5 25 15 13 29 11c13-2 25 5 27 17 2 13-8 23-22 25C20 55 10 50 8 38z"
        fill="#d6a45c"
      />
      <path d="M56 28c2 13-8 23-22 25-12 2-21-2-25-11 17 7 40 2 44-22 2 2 3 5 3 8z" fill="#b8833c" />
      {dots('#94642a', 1.9, [
        [22, 26],
        [35, 21],
        [29, 38],
        [43, 34],
        [17, 36],
      ])}
    </>
  ),
  banana: (
    <>
      <path d="M12 11l6-3c1 18 14 32 36 33 4 0 5 4 2 6C36 62 6 44 12 11z" fill="#f8cf3e" />
      <path d="M12 15c1 20 17 34 44 32C36 62 6 44 12 15z" fill="#e0a81c" />
      <path d="M12 11l6-3 0 5-6 3z" fill="#6b4a1b" />
      <path d="M53 41c4-1 7 3 3 6l-3 1z" fill="#6b4a1b" />
    </>
  ),
  apple: (
    <>
      <path
        d="M32 19c6-6 24-5 24 13 0 13-9 25-17 25-3 0-4-2-7-2s-4 2-7 2C17 57 8 45 8 32c0-18 18-19 24-13z"
        fill="#d5303b"
      />
      <path d="M49 18c4 3 7 7 7 14 0 13-9 25-17 25-3 0-4-2-7-2 15-3 22-20 17-37z" fill="#ae1f2d" />
      <path
        d="M32 20c0-6 1-10 4-14"
        fill="none"
        stroke="#6b4a1b"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M37 13c3-6 9-8 15-6-2 6-8 9-15 6z" fill={LEAF} />
      <path
        d="M15 30c0-4 2-7 5-8"
        fill="none"
        stroke="#f1848a"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </>
  ),
  berries: (
    <>
      <path d="M10 28c0-12 14-13 18-7 4-6 18-5 18 7 0 14-12 26-18 28-6-2-18-14-18-28z" fill="#d92e45" />
      <path d="M46 28c0 14-12 26-18 28 9-10 14-22 11-36 4 1 7 4 7 8z" fill="#b01c33" />
      <path
        d="M28 22c-6 1-10-1-12-5 5-1 8 0 10 2 0-4 1-7 4-9 2 3 3 5 3 9 2-2 5-3 9-2-2 4-7 6-14 5z"
        fill={LEAF}
      />
      {dots('#ffc4b8', 1.3, [
        [19, 31],
        [27, 34],
        [36, 31],
        [23, 41],
        [32, 43],
      ])}
      <circle cx="50" cy="48" r="9" fill="#3f4a9c" />
      <path d="M59 48a9 9 0 0 1-15 6.5c7 0 11-6 10-14.5a9 9 0 0 1 5 8z" fill="#2f3880" />
      <path d="M47 44l3 2 3-2-1 4h-4z" fill="#232a63" />
    </>
  ),
  grapes: (
    <>
      <path d="M32 17c1-5 3-8 7-11" fill="none" stroke="#6b4a1b" strokeWidth="3" strokeLinecap="round" />
      <path d="M34 13c4-6 12-7 18-3-4 6-11 8-18 3z" fill={LEAF} />
      {[
        [18, 24],
        [32, 22],
        [46, 24],
        [25, 34],
        [39, 34],
        [32, 45],
        [32, 56],
      ].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="8" fill={i % 2 ? '#7a3c86' : '#8d4b99'} />
          <circle cx={x - 2.5} cy={y - 2.5} r="2" fill="#c592cd" />
        </g>
      ))}
    </>
  ),
  tomato: (
    <>
      <path d="M32 16c14-6 26 3 26 18S46 57 32 57 6 49 6 34s12-24 26-18z" fill="#dd3b2f" />
      <path d="M50 17c5 4 8 10 8 17 0 15-12 23-26 23-6 0-12-2-16-5 20 3 38-11 34-35z" fill="#b82620" />
      <path
        d="M32 19c-5 5-10 5-14 2 4-3 7-4 10-4-2-3-2-6 0-9 3 2 4 4 5 7 3-3 7-4 11-3-1 4-4 6-7 6 3 2 4 4 4 7-4 0-7-2-9-6z"
        fill={LEAF}
      />
      <path
        d="M13 34c0-5 2-8 5-10"
        fill="none"
        stroke="#f58d7f"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </>
  ),
  pepper: (
    <>
      <path
        d="M31 19c-9-6-22-1-22 13 0 12 6 25 13 25 4 0 6-2 10-2s6 2 10 2c7 0 13-13 13-25 0-14-14-19-24-13z"
        fill="#e2402f"
      />
      <path d="M46 17c5 3 9 8 9 15 0 12-6 25-13 25-4 0-6-2-10-2 12-2 18-20 14-38z" fill="#bb2a20" />
      <path
        d="M25 26c-2 8-1 18 2 26"
        fill="none"
        stroke="#bb2a20"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d="M24 19c1-4 5-5 7-5 0-4 1-7 4-9l4 2c-2 2-3 4-3 7 3 0 6 1 7 4-6 4-13 4-19 1z" fill={LEAF} />
      <path
        d="M15 30c0-4 2-6 4-7"
        fill="none"
        stroke="#f79a8c"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </>
  ),
  broccoli: (
    <>
      <path d="M25 36h15l-2 17c0 3-2 5-5 5s-5-2-5-5z" fill="#a9c583" />
      <path d="M36 36h4l-2 17c0 3-2 5-5 5 3-6 4-14 3-22z" fill="#8aa966" />
      <circle cx="17" cy="30" r="11" fill={LEAF} />
      <circle cx="47" cy="30" r="11" fill="#3d6b3a" />
      <circle cx="32" cy="20" r="14" fill="#5a9150" />
      <circle cx="32" cy="34" r="9" fill={LEAF} />
      {dots('#86b777', 2, [
        [26, 14],
        [34, 11],
        [31, 21],
        [13, 26],
        [21, 29],
        [41, 19],
        [45, 26],
      ])}
    </>
  ),
  leaves: (
    <>
      <path d="M32 58C12 50 6 30 12 10c17 3 25 18 20 48z" fill={LEAF} />
      <path d="M32 58c-3-22 6-38 24-42 3 20-5 36-24 42z" fill={LEAF2} />
      <path
        d="M30 54C27 38 22 26 16 17M34 53c2-12 8-22 17-31"
        fill="none"
        stroke="#d3e3c4"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  cucumber: (
    <>
      <path
        d="M9 47C5 41 8 34 14 29l20-16c8-6 17-6 21-1 5 6 2 14-5 20L30 48c-8 6-17 5-21-1z"
        fill={LEAF}
      />
      <path d="M55 12c5 6 2 14-5 20L30 48c-8 6-17 5-21-1 20 3 44-14 46-35z" fill="#396637" />
      <circle cx="46" cy="45" r="12" fill={LEAF} />
      <circle cx="46" cy="45" r="9.5" fill="#e4efcf" />
      {dots('#a9c583', 1.4, [
        [46, 40],
        [50, 44],
        [48, 49],
        [43, 48],
        [42, 43],
      ])}
    </>
  ),
  cabbage: (
    <>
      <circle cx="32" cy="33" r="25" fill="#b9cf94" />
      <path d="M32 8a25 25 0 0 1 17 43C55 34 46 18 32 8z" fill="#9ab872" />
      <path
        d="M32 57V28M32 40c-6-2-11-7-13-14M32 36c6-3 10-8 12-14M32 50c-7 0-13-4-17-9M32 48c7 0 12-4 16-9"
        fill="none"
        stroke="#eef4df"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </>
  ),
  beet: (
    <>
      <path d="M30 20c-8-3-10-9-9-15 6 1 9 4 10 8 1-5 4-8 9-9 1 7-2 13-8 16z" fill={LEAF} />
      <path
        d="M32 18c15 0 23 9 22 19-1 11-13 14-22 23-9-9-21-12-22-23-1-10 7-19 22-19z"
        fill="#9c2451"
      />
      <path d="M47 22c5 4 7 9 7 15-1 11-13 14-22 23 2-14 16-20 15-38z" fill="#7a1a3e" />
      <path
        d="M17 35c0-5 3-8 6-9"
        fill="none"
        stroke="#d66c92"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </>
  ),
  pumpkin: (
    <>
      <path d="M30 17c0-5-1-8-4-11l6-2c3 4 4 8 4 13z" fill="#6b7a3a" />
      <ellipse cx="17" cy="37" rx="12" ry="18" fill="#dc7418" />
      <ellipse cx="47" cy="37" rx="12" ry="18" fill="#c4610f" />
      <ellipse cx="25" cy="36" rx="12" ry="20" fill="#f08a26" />
      <ellipse cx="39" cy="36" rx="12" ry="20" fill="#e27d1c" />
      <ellipse cx="32" cy="36" rx="9" ry="20.5" fill="#f79b3c" />
    </>
  ),
  melon: (
    <>
      <path d="M4 26c4 18 15 30 28 30s24-12 28-30z" fill="#e2b04a" />
      <path d="M8 26c4 15 13 25 24 25s20-10 24-25z" fill="#fbd9a0" />
      <path d="M12 26c3 12 11 20 20 20s17-8 20-20z" fill="#f7ad62" />
      {dots('#fff0d6', 1.7, [
        [24, 31],
        [32, 34],
        [40, 31],
      ])}
    </>
  ),
  kiwi: (
    <>
      <circle cx="32" cy="33" r="25" fill="#8a6235" />
      <circle cx="32" cy="33" r="21.5" fill="#9cba55" />
      <circle cx="32" cy="33" r="8" fill="#f1f1cf" />
      {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((turn) => (
        <ellipse
          key={turn}
          cx="32"
          cy="21"
          rx="1.3"
          ry="2.5"
          fill="#2b2a20"
          transform={`rotate(${turn} 32 33)`}
        />
      ))}
    </>
  ),
  mushroom: (
    <>
      <path d="M25 34h14l2 18c0 4-4 6-9 6s-9-2-9-6z" fill="#f1e6d4" />
      <path d="M36 34h3l2 18c0 4-4 6-9 6 4-7 5-15 4-24z" fill="#d9c8ab" />
      <path d="M6 32C6 17 18 8 32 8s26 9 26 24c0 7-52 7-52 0z" fill="#b98a5d" />
      <path d="M48 13c6 4 10 11 10 19 0 4-13 5-26 5 14-4 20-13 16-24z" fill="#976a3f" />
      <path
        d="M15 26c2-6 6-9 11-10"
        fill="none"
        stroke="#dcb78f"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </>
  ),
  nuts: (
    <>
      {[
        [22, 26, -35],
        [43, 24, 30],
        [32, 44, 80],
      ].map(([x, y, turn], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <path d="M0-17c9 6 12 17 7 25-3 5-11 5-14 0-5-8-2-19 7-25z" fill="#b5713a" />
          <path d="M0-17c9 6 12 17 7 25-2 3-4 4-7 4 4-8 4-19 0-29z" fill="#8f5327" />
          <path
            d="M-3-6c-2 5-2 9 0 13"
            fill="none"
            stroke="#dba46c"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      ))}
    </>
  ),
  seeds: <Seeds a="#4a4d55" b="#2f3238" line="#d9dce1" />,
  pumpkinSeeds: <Seeds a="#8fa35c" b="#6f8443" />,
  beans: (
    <>
      {[
        [21, 22, -20, '#a03a34'],
        [43, 27, 35, '#8a2c2a'],
        [25, 45, 15, '#8a2c2a'],
        [46, 50, -25, '#a03a34'],
      ].map(([x, y, turn, color], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <path d="M-13-3C-13-10-4-12 0-7c4-5 13-3 13 4 0 8-6 12-13 12S-13 5-13-3z" fill={color} />
          <path
            d="M-8-5c1-2 3-2 4-1"
            fill="none"
            stroke="#e39a90"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      ))}
    </>
  ),
  tofu: (
    <>
      <path d="M8 26l25-12 24 9-25 13z" fill="#fffaf0" />
      <path d="M8 26l24 10v18L8 44z" fill="#f0e6d2" />
      <path d="M57 23L32 36v18l25-13z" fill="#dccfb4" />
      {dots('#dccfb4', 1.5, [
        [15, 36],
        [23, 43],
        [19, 41],
      ])}
    </>
  ),
  sausage: (
    <>
      <path
        d="M9 21c-4 14 6 32 26 34 11 1 20-3 21-8s-5-7-13-7c-11 0-16-8-15-18 0-7-3-11-9-10-5 0-8 4-10 9z"
        fill="#c8553f"
      />
      <path d="M9 21c2 18 16 29 47 26-1 5-10 9-21 8C15 53 5 35 9 21z" fill="#a33c2b" />
      <path
        d="M17 23c1 8 5 14 11 18"
        fill="none"
        stroke="#ec9a84"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </>
  ),
  shrimp: (
    <>
      <path
        d="M50 18C38 6 14 10 10 30c-3 17 13 28 27 24 4-1 5-6 1-7-10-1-15-7-13-15 2-7 12-8 19-3 7 4 12-4 6-11z"
        fill="#f28a63"
      />
      <path
        d="M12 26c6 0 10 2 13 6M11 38c5-2 10-2 14 0M20 50c2-4 5-6 9-6M25 13c0 5 1 9 4 12"
        fill="none"
        stroke="#ffd2bd"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="44" cy="20" r="2" fill="#17181b" />
      <path d="M37 54c5 2 9 1 12-2-3-3-7-4-11-3z" fill="#d86a42" />
    </>
  ),
  pizza: (
    <>
      <path d="M6 18c16-10 36-10 52 0L33 59c-1 1-2 1-3 0z" fill="#f7c95c" />
      <path d="M6 18c16-10 36-10 52 0l-4 6c-14-8-30-8-44 0z" fill="#c8772f" />
      <circle cx="25" cy="29" r="5" fill="#c8372f" />
      <circle cx="40" cy="32" r="5" fill="#c8372f" />
      <circle cx="31" cy="44" r="4" fill="#c8372f" />
    </>
  ),
  burger: (
    <>
      <path d="M7 27C8 14 19 8 32 8s24 6 25 19z" fill="#dd9a45" />
      <path d="M5 31c5-3 9 3 14 0s9 3 13 0 9 3 13 0 9 2 14 0v5H5z" fill={LEAF2} />
      <rect x="6" y="35" width="52" height="9" rx="4.5" fill="#7a3f22" />
      <path d="M8 34h48L44 40z" fill="#f8c741" />
      <path d="M8 46h48v3c0 4-4 7-8 7H16c-4 0-8-3-8-7z" fill="#c98434" />
      {dots('#fbe5c0', 1.5, [
        [22, 17],
        [32, 14],
        [42, 18],
        [29, 21],
      ])}
    </>
  ),
  sandwich: (
    <>
      <path d="M5 40L32 12l27 28z" fill="#f0cf9b" />
      <path d="M5 40h54v4H5z" fill={LEAF2} />
      <path d="M5 44h54v4H5z" fill="#d5473c" />
      <path d="M5 48h54v5c0 2-1 3-3 3H8c-2 0-3-1-3-3z" fill="#d9a55f" />
      <path d="M32 12l27 28h-9L30 14z" fill="#b9762f" />
    </>
  ),
  salad: (
    <Bowl
      ware="#e6e2da"
      shade="#c9c3b7"
      heap
      fill={LEAF2}
      bits={
        <>
          <path d="M14 27c2-7 8-10 14-9-1 7-7 11-14 9zM36 17c6-2 12 0 15 7-7 2-13-1-15-7z" fill={LEAF} />
          <circle cx="30" cy="26" r="5.5" fill="#dd3b2f" />
          <circle cx="42" cy="28" r="4" fill="#dd3b2f" />
          <circle cx="21" cy="30" r="3" fill="#fdf6e3" />
        </>
      }
    />
  ),
  pastry: (
    <>
      {[46, 37, 28].map((y, i) => (
        <g key={y}>
          <ellipse cx="32" cy={y + 3} rx={26 - i} ry="8" fill="#b36a26" />
          <ellipse cx="32" cy={y} rx={26 - i} ry="8" fill="#e6a650" />
        </g>
      ))}
      <path d="M16 27c6 4 9 0 15 3s4 12 9 11 1-10 8-14c-3-4-26-6-32 0z" fill="#b5303c" />
      <rect x="26" y="18" width="12" height="7" rx="2" fill="#ffe28a" />
    </>
  ),
  chocolate: (
    <>
      <rect x="12" y="7" width="40" height="50" rx="4" fill="#5b3420" />
      {[0, 1, 2, 3].flatMap((row) =>
        [0, 1].map((col) => (
          <g key={row + '-' + col}>
            <rect
              x={15 + col * 18}
              y={10 + row * 11.5}
              width="16"
              height="9.5"
              rx="1.5"
              fill="#7a4a2e"
            />
            <path d={`M${15 + col * 18} ${19.5 + row * 11.5}h16v-9.5z`} fill="#6a3e25" />
          </g>
        )),
      )}
      <path d="M8 40l48-7v21c0 3-2 5-5 5H13c-3 0-5-2-5-5z" fill="#c8202d" />
    </>
  ),
  coffee: (
    <>
      <path d="M46 28h6c5 0 7 4 6 9s-6 9-13 9z" fill="none" stroke="#a02f2c" strokeWidth="4" />
      <path d="M8 24h40v16c0 9-7 15-15 15H23c-8 0-15-6-15-15z" fill="#d14a43" />
      <path d="M38 24h10v16c0 9-7 15-15 15h-3c6-7 9-18 8-31z" fill="#a02f2c" />
      <ellipse cx="28" cy="24" rx="20" ry="5.5" fill="#f0f2f5" />
      <ellipse cx="28" cy="24" rx="16.5" ry="3.8" fill="#6a3f24" />
      <path
        d="M21 15c-3-4 3-6 0-10M33 15c-3-4 3-6 0-10"
        fill="none"
        stroke="#b9c0c9"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </>
  ),
  shake: (
    <>
      <path d="M16 18h32l-3 36c0 3-2 5-5 5H24c-3 0-5-2-5-5z" fill="#d8e2ee" />
      <path d="M17.5 28h29l-2 25c0 2-2 3-4 3h-17c-2 0-4-1-4-3z" fill="#a8744a" />
      <path d="M14 11h36v8H14z" fill="#24262b" />
      <rect x="27" y="4" width="10" height="8" rx="2" fill="#24262b" />
      <path d="M23 23l2 30" stroke="#fff" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  butter: (
    <>
      <path d="M6 42h52v6c0 3-2 5-5 5H11c-3 0-5-2-5-5z" fill="#cfd6df" />
      <path d="M10 26l10-9h32l-8 9z" fill="#ffe9a3" />
      <path d="M10 26h34v16H10z" fill="#fbd563" />
      <path d="M44 26l8-9v16l-8 9z" fill="#e3b437" />
    </>
  ),
  oil: (
    <>
      <path
        d="M26 6h12v12c0 4 8 7 8 14v22c0 3-2 5-5 5H23c-3 0-5-2-5-5V32c0-7 8-10 8-14z"
        fill="#f3c645"
      />
      <path d="M38 18c0 4 8 7 8 14v22c0 3-2 5-5 5h-4c3-14 2-28-3-41z" fill="#d79f1f" />
      <rect x="25" y="4" width="14" height="7" rx="2" fill="#6b4a1b" />
      <rect x="18" y="37" width="28" height="13" fill="#fdf3d4" />
    </>
  ),
  honey: (
    <>
      <path d="M13 20h38v32c0 4-3 6-6 6H19c-3 0-6-2-6-6z" fill="#efa421" />
      <path d="M43 20h8v32c0 4-3 6-6 6h-7c4-10 6-24 5-38z" fill="#cf800f" />
      <rect x="10" y="10" width="44" height="11" rx="4" fill="#c8433d" />
      <rect x="13" y="30" width="38" height="16" fill="#fdf3d4" />
      <path d="M32 33l5 3v5l-5 3-5-3v-5z" fill="#efa421" />
    </>
  ),
  jam: (
    <>
      <path d="M13 20h38v32c0 4-3 6-6 6H19c-3 0-6-2-6-6z" fill="#b5303c" />
      <path d="M43 20h8v32c0 4-3 6-6 6h-7c4-10 6-24 5-38z" fill="#8f2230" />
      <path d="M9 10h46l-3 12H12z" fill="#f0cf9b" />
      <path d="M12 18h40l-1 4H13z" fill="#d9a55f" />
      <rect x="13" y="30" width="38" height="16" fill="#fdf3d4" />
      {dots('#c8303c', 4, [
        [27, 39],
        [36, 37],
      ])}
    </>
  ),
  salt: (
    <>
      <path d="M20 20h24l5 33c0 3-2 5-5 5H20c-3 0-5-2-5-5z" fill="#bcd3ec" />
      <path d="M38 20h6l5 33c0 3-2 5-5 5h-7c3-11 3-25 1-38z" fill="#93b2d6" />
      <path d="M20.5 34h23l2 18c0 2-1 3-3 3h-21c-2 0-3-1-3-3z" fill="#f3f7fb" />
      <path d="M19 21c0-9 5-15 13-15s13 6 13 15z" fill="#8d97a6" />
      {dots('#3b4048', 1.5, [
        [27, 13],
        [32, 11],
        [37, 13],
        [32, 16],
      ])}
    </>
  ),
  onion: (
    <>
      <path d="M30 6c1 5 1 8 0 12h5c0-4 1-7 4-11-2 0-4 1-5 2 0-2-1-3-4-3z" fill="#8aa966" />
      <path d="M32 15c5 7 24 10 24 25 0 11-11 17-24 17S8 51 8 40c0-15 19-18 24-25z" fill="#d98a3a" />
      <path d="M32 15c5 7 24 10 24 25 0 11-11 17-24 17 16-9 14-30 0-42z" fill="#b96c22" />
      <path
        d="M27 24c-8 6-11 13-9 22M32 22v32"
        fill="none"
        stroke="#f2bb7d"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </>
  ),
  eggplant: (
    <>
      <path d="M41 18c10 4 9 18-1 28-9 10-24 15-31 8s-3-19 6-26c7-6 17-14 26-10z" fill="#5a3274" />
      <path d="M46 23c4 6 1 15-6 23-9 10-24 15-31 8 18 2 38-12 37-31z" fill="#43225a" />
      <path d="M34 17c4-4 8-5 12-4l6-7 4 4-6 6c2 4 2 8 0 12-6-1-12-5-16-11z" fill={LEAF} />
      <path
        d="M15 38c2-4 5-7 9-9"
        fill="none"
        stroke="#a583bd"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
    </>
  ),
  corn: (
    <>
      <path d="M32 4c9 5 13 16 13 28 0 13-6 22-13 22s-13-9-13-22c0-12 4-23 13-28z" fill="#f7c93c" />
      {dots('#dfa31c', 1.7, [
        [27, 16],
        [33, 13],
        [38, 18],
        [25, 24],
        [31, 22],
        [37, 26],
        [27, 32],
        [33, 31],
        [40, 34],
      ])}
      <path d="M10 26c12 3 21 13 22 33C18 59 8 46 10 26z" fill={LEAF2} />
      <path d="M54 26c-12 3-21 13-22 33 14 0 24-13 22-33z" fill={LEAF} />
    </>
  ),
  dates: (
    <>
      {[
        [21, 24, -30],
        [44, 26, 25],
        [32, 45, 85],
      ].map(([x, y, turn], i) => (
        <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
          <rect x="-9" y="-16" width="18" height="32" rx="9" fill="#7b3f22" />
          <path d="M2-16c4 0 7 4 7 8V7c0 5-4 9-9 9 5-8 6-22 2-32z" fill="#5c2c15" />
          <path
            d="M-4-9c-1 5-1 10 0 15"
            fill="none"
            stroke="#b8754c"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      ))}
    </>
  ),
  sugar: (
    <>
      {[
        [32, 21],
        [19, 41],
        [45, 41],
      ].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <path d="M-13-5L0-12l13 7L0 2z" fill="#f4f8fc" />
          <path d="M-13-5L0 2v15l-13-7z" fill="#cbd8e6" />
          <path d="M13-5L0 2v15l13-7z" fill="#a9bbce" />
        </g>
      ))}
    </>
  ),
  sauce: (
    <>
      <path d="M15 20h34v32c0 4-3 6-6 6H21c-3 0-6-2-6-6z" fill="#fbe9c0" />
      <path d="M42 20h7v32c0 4-3 6-6 6h-6c4-10 6-24 5-38z" fill="#e5c98a" />
      <rect x="12" y="9" width="40" height="12" rx="4" fill="#2f62b5" />
      <rect x="15" y="31" width="34" height="15" fill="#fff" />
      <path
        d="M22 41c4-6 8 4 11-1s5-3 9-1"
        fill="none"
        stroke="#c8433d"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </>
  ),
  meal: (
    <>
      <path d="M8 44C8 28 18 18 32 18s24 10 24 26z" fill="#8d97a6" />
      <path d="M44 22c7 4 12 12 12 22H42c2-8 3-15 2-22z" fill="#737d8c" />
      <rect x="4" y="44" width="56" height="7" rx="3.5" fill="#5a6370" />
      <circle cx="32" cy="14" r="4.5" fill="#5a6370" />
      <path
        d="M17 36c2-6 6-10 11-11"
        fill="none"
        stroke="#c5ccd6"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </>
  ),
}

export const Food = ({ of, className }) => (
  <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
    {art[of] ?? art.meal}
  </svg>
)
