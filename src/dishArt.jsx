import React from 'react'

// Dishes of the kitchen at home, in the same flat style as foodArt.jsx: a 64 by 64 box, light from the top
// left, the darker side on the right.
export const dots = (color, r, list) =>
  list.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={r} fill={color} />)

export const Bowl = ({ ware = '#2f62b5', shade = '#234c92', heap, fill, bits }) => (
  <>
    <path d="M6 31c0 15 11 25 26 25s26-10 26-25z" fill={ware} />
    <path d="M40 55c11-3 18-12 18-24H46c0 10-2 18-6 24z" fill={shade} />
    <ellipse cx="32" cy="31" rx="26" ry="8" fill={shade} />
    {heap ? (
      <path d="M9 31c2-10 12-17 23-17s21 7 23 17c-4 6-42 6-46 0z" fill={fill} />
    ) : (
      <ellipse cx="32" cy="31.5" rx="22.5" ry="6" fill={fill} />
    )}
    {bits}
  </>
)

// The same shape at several places, with a turn.
const put = (list, shape) =>
  list.map(([x, y, turn = 0], i) => (
    <g key={i} transform={`translate(${x} ${y}) rotate(${turn})`}>
      {shape}
    </g>
  ))

const meat = (
  <>
    <rect x="-6" y="-3.5" width="12" height="7" rx="3" fill="#8a4a2c" />
    <path d="M-3-3.5h6c2 0 3 1 3 3H-6c0-2 1-3 3-3z" fill="#a8623f" />
  </>
)
const greens = (list) => dots('#4c7f46', 1.4, list)

export const dishArt = {
  besh: (
    <>
      <ellipse cx="32" cy="38" rx="30" ry="18" fill="#234c92" />
      <ellipse cx="32" cy="35" rx="30" ry="18" fill="#2f62b5" />
      <ellipse cx="32" cy="34" rx="24" ry="13" fill="#e9dcc0" />
      {put(
        [
          [17, 34],
          [27, 27],
          [40, 28],
          [48, 35],
          [37, 41],
          [25, 41],
        ],
        <>
          <path d="M-9 0L0-5.5 9 0 0 5.5z" fill="#fbe8b8" />
          <path d="M0-5.5L9 0 0 5.5z" fill="#ecce8b" />
        </>,
      )}
      {put(
        [
          [25, 33, -16],
          [39, 34, 14],
          [32, 25, 4],
        ],
        meat,
      )}
      <ellipse cx="33" cy="38" rx="5" ry="2.6" fill="none" stroke="#fff" strokeWidth="1.8" />
      <ellipse cx="22" cy="28" rx="3.6" ry="2" fill="none" stroke="#fff" strokeWidth="1.6" />
      {greens([
        [30, 31],
        [44, 30],
        [18, 38],
      ])}
    </>
  ),
  kuyrdak: (
    <>
      <path d="M4 27c-2 5 0 9 5 9M60 27c2 5 0 9-5 9" fill="none" stroke="#565d69" strokeWidth="3.4" />
      <path d="M6 29c0 16 10 27 26 27s26-11 26-27z" fill="#3b414b" />
      <path d="M41 55c11-4 17-13 17-26H46c1 10-1 19-5 26z" fill="#2a2e36" />
      <ellipse cx="32" cy="29" rx="26" ry="9" fill="#565d69" />
      <ellipse cx="32" cy="29.5" rx="22" ry="6.8" fill="#8f5326" />
      {put(
        [
          [18, 28, -10],
          [34, 32, 8],
          [46, 28, 20],
          [31, 23, -5],
        ],
        <>
          <rect x="-5" y="-4" width="10" height="7.5" rx="2" fill="#f0c65d" />
          <path d="M1-4h2a2 2 0 0 1 2 2v3.5a2 2 0 0 1-2 2H1z" fill="#dba63a" />
        </>,
      )}
      {put(
        [
          [25, 30, 18],
          [40, 25, -14],
        ],
        meat,
      )}
      {greens([
        [22, 24],
        [36, 27],
        [47, 32],
      ])}
    </>
  ),
  lagman: (
    <Bowl
      ware="#e6e2da"
      shade="#c9c3b7"
      fill="#cf5a28"
      bits={
        <>
          <g fill="none" stroke="#f8e3b0" strokeWidth="2.6" strokeLinecap="round">
            <path d="M12 31c5-5 9 3 15 0s10-5 17-1" />
            <path d="M16 34c6-4 11 3 18 0s11-3 15-1" />
            <path d="M21 27.5c6-2 10 3 15 1s8-2 11 0" />
          </g>
          <rect x="17" y="26" width="8" height="4" rx="2" fill="#c8202f" transform="rotate(-18 21 28)" />
          <rect x="42" y="31" width="8" height="4" rx="2" fill="#6fa35c" transform="rotate(16 46 33)" />
          {put(
            [
              [33, 26, 10],
              [29, 34, -6],
            ],
            <g transform="scale(.8)">{meat}</g>,
          )}
        </>
      }
    />
  ),
  manty: (
    <>
      <ellipse cx="32" cy="49" rx="29" ry="9" fill="#b8833f" />
      <ellipse cx="32" cy="46.5" rx="29" ry="9" fill="#dcae6a" />
      {put(
        [
          [32, 22],
          [18, 39],
          [46, 39],
        ],
        <>
          <path d="M-14 3c0-9 6-13 14-13S14-6 14 3C14 9 8 11 0 11S-14 9-14 3z" fill="#f7ebd2" />
          <path d="M5-9.5C11-8 14-4 14 3 14 9 8 11 0 11 9 7 10-3 5-9.5z" fill="#e2cda4" />
          <path
            d="M-9-4C-4-1-2-1 0-3c2 2 4 2 9-1M0-3v8M-6 4c3-2 4-4 6-7 2 3 3 5 6 7"
            fill="none"
            stroke="#c9a86f"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </>,
      )}
    </>
  ),
  samsa: (
    <>
      <path
        d="M32 7c3 0 5 2 7 5l20 35c3 6 0 10-6 10H11c-6 0-9-4-6-10l20-35c2-3 4-5 7-5z"
        fill="#e8ab4f"
      />
      <path d="M32 7c3 0 5 2 7 5l20 35c3 6 0 10-6 10H38C48 44 43 22 32 7z" fill="#c9832f" />
      <path
        d="M32 16v17M32 33L15 50M32 33l17 17"
        fill="none"
        stroke="#a9661f"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {dots('#fdf0cd', 1.5, [
        [27, 26],
        [23, 35],
        [32, 42],
        [26, 49],
        [38, 49],
        [40, 36],
        [36, 25],
        [17, 45],
      ])}
    </>
  ),
  baursak: (
    <>
      {put(
        [
          [32, 17, 12],
          [21, 31, -14],
          [43, 31, 18],
          [12, 46, 8],
          [52, 46, -10],
          [32, 47],
        ],
        <>
          <rect x="-11" y="-9" width="22" height="18" rx="9" fill="#eaac50" />
          <path d="M3-9c5 0 8 4 8 9s-3 9-9 9h-4C5 6 7-2 3-9z" fill="#c98030" />
          <path
            d="M-7-2c1-3 3-4 6-4"
            fill="none"
            stroke="#fbdc9d"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </>,
      )}
    </>
  ),
  kurt: (
    <>
      <ellipse cx="32" cy="48" rx="29" ry="10" fill="#234c92" />
      <ellipse cx="32" cy="45" rx="29" ry="10" fill="#2f62b5" />
      {put(
        [
          [32, 19],
          [20, 30, 40],
          [43, 30, -20],
          [13, 42, 10],
          [32, 42, 70],
          [51, 42, 30],
        ],
        <>
          <circle r="9.5" fill="#faf6ea" />
          <path d="M4-8.6a9.5 9.5 0 0 1-6 17.9C5 6 8-2 4-8.6z" fill="#dcd3bd" />
          {dots('#cfc4a8', 0.9, [
            [-4, -2],
            [-1, 4],
            [1, -5],
          ])}
        </>,
      )}
    </>
  ),
  shubat: (
    <>
      <path d="M24 52h16l2 6H22z" fill="#8e2430" />
      <path d="M5 26c0 17 11 28 27 28s27-11 27-28z" fill="#b5303c" />
      <path d="M41 52c12-4 18-14 18-26H47c1 11-1 20-6 26z" fill="#8e2430" />
      <ellipse cx="32" cy="26" rx="27" ry="9" fill="#8e2430" />
      <ellipse cx="32" cy="26.5" rx="23.5" ry="6.8" fill="#fffaf0" />
      <path
        d="M14 27c6 4 14 5 22 4"
        fill="none"
        stroke="#e6dcc6"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M11 38c3-4 6-4 8 0s5 4 8 0 6-4 8 0 5 4 8 0 5-4 8-1"
        fill="none"
        stroke="#f6c86a"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </>
  ),
  kozhe: (
    <Bowl
      fill="#f8f0dc"
      bits={
        <>
          {dots('#dcb466', 1.9, [
            [17, 31],
            [23, 34],
            [27, 29],
            [36, 34],
            [41, 29],
            [47, 32],
            [32, 31.5],
          ])}
          {put(
            [
              [21, 28.5, -8],
              [42, 33.5, 10],
            ],
            <g transform="scale(.7)">{meat}</g>,
          )}
          {greens([
            [30, 34.5],
            [36, 28.5],
          ])}
          <path
            d="M13 43c3-3 5-3 7 0s4 3 7 0 5-3 7 0 4 3 7 0 5-3 7-1"
            fill="none"
            stroke="#f6c86a"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </>
      }
    />
  ),
  sorpa: (
    <Bowl
      ware="#e6e2da"
      shade="#c9c3b7"
      fill="#dba547"
      bits={
        <>
          {dots('#f1c878', 1.8, [
            [15, 31],
            [24, 35],
            [45, 29],
            [40, 34.5],
          ])}
          <ellipse cx="38" cy="29" rx="4.6" ry="2" fill="none" stroke="#fff4d8" strokeWidth="1.6" />
          {put([[27, 30, -8]], <g transform="scale(1.15)">{meat}</g>)}
          {greens([
            [19, 29],
            [34, 34],
            [48, 32.5],
          ])}
        </>
      }
    />
  ),
  lepeshka: (
    <>
      <circle cx="32" cy="33" r="27" fill="#c17a2b" />
      <circle cx="32" cy="31" r="27" fill="#e9ad55" />
      <path d="M42 6a27 27 0 0 1-16 51C46 50 51 26 42 6z" fill="#d6923c" />
      <circle cx="32" cy="31" r="15.5" fill="#c9822f" />
      <circle cx="32" cy="30" r="15" fill="#dc9a42" />
      {dots('#9c5d1c', 1.5, [
        [32, 30],
        [32, 22],
        [39, 26],
        [39, 34],
        [32, 38],
        [25, 34],
        [25, 26],
      ])}
      {dots('#fdf0cd', 1.3, [
        [14, 22],
        [23, 11],
        [38, 9.5],
        [50, 20],
        [53, 35],
        [43, 50],
        [28, 53],
        [13, 42],
      ])}
    </>
  ),
  shelpek: (
    <>
      {[45, 38, 31].map((y) => (
        <g key={y}>
          <path d={`M4 ${y}c0 8 12 13 28 13s28-5 28-13z`} fill="#c98a3a" />
          <ellipse cx="32" cy={y} rx="28" ry="11.5" fill="#f0c071" />
        </g>
      ))}
      <path d="M43 20.5c10 2 17 6 17 10.5 0 6-12 11.5-28 11.5 15-4 19-14 11-22z" fill="#dda44f" />
      <g fill="#c07c2e">
        <ellipse cx="20" cy="28" rx="4.5" ry="1.8" />
        <ellipse cx="33" cy="25" rx="3" ry="1.2" />
        <ellipse cx="30" cy="35" rx="5" ry="1.9" />
        <ellipse cx="45" cy="31" rx="3.5" ry="1.5" />
        <ellipse cx="14" cy="33" rx="2.5" ry="1.1" />
      </g>
    </>
  ),
  zhent: (
    <>
      {put(
        [
          [32, 17],
          [18, 36],
          [46, 36],
        ],
        <>
          <path d="M-15 3L0 12l15-9v8L0 20l-15-9z" fill="#a9763a" />
          <path d="M0 12l15-9v8L0 20z" fill="#8f5f2b" />
          <path d="M-15 3L0-6 15 3 0 12z" fill="#dcb072" />
          {dots('#5d2f24', 1.7, [
            [-6, 3],
            [3, 0],
            [2, 7],
          ])}
          {dots('#fbe8c0', 1.2, [
            [-2, -1],
            [8, 3],
            [-3, 7],
          ])}
        </>,
      )}
    </>
  ),
  cheburek: (
    <>
      <path d="M4 42C4 22 17 9 35 9c15 0 25 11 25 25 0 9-6 14-14 14H11c-5 0-7-2-7-6z" fill="#b9741f" />
      <path d="M8 40c1-16 12-27 27-27 12 0 21 9 21 20 0 7-4 11-11 11H13c-4 0-5-1-5-4z" fill="#e9ad55" />
      <path d="M43 15c8 3 13 10 13 18 0 7-4 11-11 11H32c12-5 16-17 11-29z" fill="#d6923c" />
      <path
        d="M9 31l5 2M13 22l5 4M20 15l3 5M30 11l1 6M41 12l-2 6M50 18l-5 4M56 27l-6 2"
        stroke="#b9741f"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <g fill="#f8d690">
        <ellipse cx="25" cy="33" rx="5" ry="3.5" />
        <ellipse cx="37" cy="27" rx="3.5" ry="2.5" />
        <ellipse cx="19" cy="39" rx="2.5" ry="1.7" />
      </g>
      <ellipse cx="38" cy="37" rx="3.6" ry="2.3" fill="#bb7826" />
    </>
  ),
  belyash: (
    <>
      <ellipse cx="32" cy="38" rx="28" ry="20" fill="#b06c22" />
      <ellipse cx="32" cy="32" rx="28" ry="21" fill="#e6a74d" />
      <path d="M44 13c10 4 16 11 16 19 0 12-12 21-28 21 16-7 21-24 12-40z" fill="#cd8733" />
      <path
        d="M32 21v-7M42 24l6-5M45 32h8M41 39l6 5M32 42v7M23 39l-6 5M19 32h-8M22 24l-6-5"
        stroke="#b06c22"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <ellipse cx="32" cy="31.5" rx="11" ry="8" fill="#6d3820" />
      {dots('#a8623f', 2.2, [
        [28, 29],
        [35, 28],
        [32, 34],
        [38, 33],
        [26, 34],
      ])}
      {dots('#f1dcb8', 1.3, [
        [31, 30],
        [36, 31.5],
        [29, 32.5],
      ])}
    </>
  ),
  pirozhok: (
    <>
      {put(
        [
          [37, 21, 14],
          [27, 43, -10],
        ],
        <>
          <path d="M-25 3C-23-9-10-13 0-13S23-9 25 3C23 11 12 13 0 13S-23 11-25 3z" fill="#e6a74d" />
          <path d="M10-12c8 2 14 7 15 15-2 8-13 10-25 10C14 8 17-3 10-12z" fill="#cd8733" />
          <path
            d="M-17-1c5-4 7 1 11-1s6-3 10 0 7-2 11 1"
            fill="none"
            stroke="#a9661f"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M-14-7c3-2 6-3 10-3"
            fill="none"
            stroke="#fbdc9d"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </>,
      )}
    </>
  ),
  shashlyk: (
    <>
      {put(
        [
          [23, 27, -45],
          [41, 40, -45],
        ],
        <>
          <path d="M-31 0h61" stroke="#7d8797" strokeWidth="2.6" strokeLinecap="round" />
          {[-15, 0, 15].map((x) => (
            <g key={x} transform={`translate(${x} 0)`}>
              <rect x="-6" y="-7" width="12" height="14" rx="4" fill="#9a5230" />
              <path d="M1-7h1a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-3C3 3 3-3 1-7z" fill="#733719" />
              <path d="M-3-4v8" stroke="#c98257" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          ))}
          {[-7.5, 7.5].map((x) => (
            <ellipse
              key={x}
              cx={x}
              cy="0"
              rx="2"
              ry="7.5"
              fill="#f3e5f0"
              stroke="#a65a8e"
              strokeWidth="1"
            />
          ))}
        </>,
      )}
    </>
  ),
  rolls: (
    <>
      {put(
        [
          [32, 18],
          [17, 42],
          [47, 42],
        ],
        <>
          <path d="M-14 0v7c0 5 6 8 14 8s14-3 14-8V0z" fill="#1f2a2b" />
          <ellipse rx="14" ry="9" fill="#2f3d3d" />
          <ellipse rx="11.5" ry="7" fill="#fdfbf4" />
          <path d="M-5-1c2-4 8-4 10-1s-1 5-5 5-6-1-5-4z" fill="#f0793e" />
          <path d="M1-3c3 0 5 1 4 3S1 1 0-1z" fill="#6fa35c" />
        </>,
      )}
    </>
  ),
  hotdog: (
    <g transform="rotate(-28 32 32)">
      <rect x="4" y="22" width="56" height="26" rx="13" fill="#c9832f" />
      <rect x="4" y="19" width="56" height="26" rx="13" fill="#eab15c" />
      <rect x="0" y="24" width="64" height="13" rx="6.5" fill="#a83324" />
      <rect x="0" y="23" width="64" height="11" rx="5.5" fill="#cf4a35" />
      <path
        d="M8 29c3-5 5-5 8 0s5 5 8 0 5-5 8 0 5 5 8 0 5-5 8 0 4 4 8 0"
        fill="none"
        stroke="#f8cf4f"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path d="M4 36c2 6 7 9 13 9h30c6 0 11-3 13-9z" fill="#eab15c" />
      <path d="M36 45h11c6 0 11-3 13-9H48c-2 5-6 8-12 9z" fill="#d6923c" />
    </g>
  ),
  okroshka: (
    <Bowl
      fill="#f8f6ea"
      bits={
        <>
          {put(
            [
              [18, 31],
              [37, 29],
              [44, 33.5],
            ],
            <>
              <ellipse rx="4" ry="2.2" fill="#5d9450" />
              <ellipse rx="2.9" ry="1.5" fill="#cfe3b4" />
            </>,
          )}
          {put(
            [
              [27, 34],
              [48, 29.5],
            ],
            <>
              <ellipse rx="3.6" ry="2" fill="#d2386b" />
              <ellipse rx="2.7" ry="1.4" fill="#fdf3f5" />
            </>,
          )}
          <ellipse cx="28" cy="29" rx="4" ry="2.2" fill="#fff" />
          <circle cx="28" cy="29" r="1.5" fill="#f5b335" />
          {greens([
            [22, 28],
            [33, 32.5],
            [40, 32],
            [14, 32],
          ])}
        </>
      }
    />
  ),
  mash: (
    <Bowl
      heap
      ware="#e6e2da"
      shade="#c9c3b7"
      fill="#f8df97"
      bits={
        <>
          <path
            d="M15 28c6 3 10-3 17 0s11 2 16-1M21 21c5 2 8-2 13 0s7 1 10 0"
            fill="none"
            stroke="#e4bd5c"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path d="M27 11l9-1 4 5-9 2z" fill="#fff1a8" />
          <path d="M31 17l9-2v3l-9 3zM27 11l4 6v4l-4-6z" fill="#f0cf5e" />
          {greens([
            [22, 25],
            [40, 24],
            [34, 26],
          ])}
        </>
      }
    />
  ),
  fries: (
    <>
      {[
        [15, 14, -10],
        [21, 8, -5],
        [27, 11, 2],
        [33, 5, -2],
        [39, 10, 4],
        [45, 8, 8],
        [50, 15, 12],
      ].map(([x, y, turn], i) => (
        <g key={x} transform={`rotate(${turn} ${x} 40)`}>
          <rect x={x - 3} y={y} width="6.5" height="34" rx="1.5" fill={i % 2 ? '#f6cb55' : '#fbdb78'} />
          <rect x={x + 1.5} y={y} width="2" height="34" fill="#e0a932" />
        </g>
      ))}
      <path d="M9 27c14 8 32 8 46 0l-5 28c0 3-2 4-5 4H19c-3 0-5-1-5-4z" fill="#c8202f" />
      <path d="M55 27l-5 28c0 3-2 4-5 4h-8c6-8 8-18 8-28 4-1 7-2 10-4z" fill="#9c1623" />
    </>
  ),
  ramen: (
    <>
      <path d="M46 4L34 24M55 8L41 25" stroke="#b8833f" strokeWidth="3" strokeLinecap="round" />
      <path d="M10 24h44l-6 32c0 2-2 3-4 3H20c-2 0-4-1-4-3z" fill="#fdfbf4" />
      <path d="M54 24l-6 32c0 2-2 3-4 3h-9c5-10 7-23 7-35z" fill="#dfdacb" />
      <path d="M11.5 32h41l-3 16h-35z" fill="#c8202f" />
      <path d="M52.5 32l-3 16H39c2-5 3-11 3-16z" fill="#9c1623" />
      <ellipse cx="32" cy="24" rx="23" ry="6.5" fill="#dfdacb" />
      <ellipse cx="32" cy="24" rx="20" ry="4.8" fill="#c9762b" />
      <g fill="none" stroke="#f8dc92" strokeWidth="2.6" strokeLinecap="round">
        <path d="M15 24c5-5 9 3 15 0s10-3 17 0" />
        <path d="M20 27c5-3 9 1 14 0s6-2 9-1" />
        <path d="M22 21c5-1 8 2 12 1" />
      </g>
      {greens([
        [28, 26],
        [38, 22],
      ])}
    </>
  ),
  iceCream: (
    <>
      <path d="M17 33h30L34 60c-1 2-3 2-4 0z" fill="#e0a552" />
      <path d="M37 33h10L34 60c-1 1-1 1-2 1 4-9 6-18 5-28z" fill="#c07f2e" />
      <path d="M22 36l13 17M30 34l9 13M41 36L28 53M33 34l-9 12" stroke="#b06c22" strokeWidth="1.6" />
      <path d="M13 31c-1-9 6-14 13-14s14 5 13 14c0 6-26 6-26 0z" fill="#f7a8b4" />
      <path d="M26 31c-1-9 5-14 12-14s14 5 13 14c0 6-25 6-25 0z" fill="#fff3d9" />
      <path d="M43 18c6 2 9 7 8 13 0 4-7 5-13 5 8-4 9-11 5-18z" fill="#ecd7ae" />
      <path d="M20 17C20 8 26 4 32 4s13 5 12 13c-1 6-24 6-24 0z" fill="#8a4a2c" />
      <path d="M36 5c5 1 9 6 8 12 0 4-6 5-12 4 7-3 8-10 4-16z" fill="#6d3820" />
      <path
        d="M25 13c1-3 3-4 5-5"
        fill="none"
        stroke="#c98257"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </>
  ),
  casserole: (
    <>
      <path
        d="M5 30l22-15c2-1 4-1 6 0l26 13v17c0 2-1 3-3 4L30 58c-2 0-3 0-5-1L7 46c-1-1-2-2-2-4z"
        fill="#fbf0d2"
      />
      <path d="M59 28v17c0 2-1 3-3 4L30 58c-1 0-2 0-2-1V39z" fill="#ecd9ab" />
      <path d="M5 30l22-15c2-1 4-1 6 0l26 13v4L28 42 5 33z" fill="#c07f2e" />
      <path d="M5 30l22-15c2-1 4-1 6 0l26 13-31 11z" fill="#eab15c" />
      <path d="M20 27l12-7M30 31l14-7" stroke="#fbdc9d" strokeWidth="2.4" strokeLinecap="round" />
      {dots('#5d2f24', 1.8, [
        [12, 40],
        [21, 48],
        [36, 47],
        [48, 41],
        [51, 36],
        [23, 42],
      ])}
    </>
  ),
}
