import React from 'react'

export default function Artwork() {
  return (
    <svg className="art" viewBox="0 0 700 780" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#104934" />
          <stop offset="0.56" stopColor="#5d9873" />
          <stop offset="1" stopColor="#cde5b3" />
        </linearGradient>
        <linearGradient id="ground" x2=".25" y2="1">
          <stop stopColor="#93bd75" />
          <stop offset="1" stopColor="#174f40" />
        </linearGradient>
        <linearGradient id="track" x2=".2" y2="1">
          <stop stopColor="#fdc272" />
          <stop offset="1" stopColor="#f26746" />
        </linearGradient>
        <filter id="grain">
          <feTurbulence baseFrequency=".58" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <g id="fir">
          <path d="M-3 0v-100h6V0M0-130l-15 51 7-4-16 39 12-5-22 41L0-18 32-8 14-50l10 6-16-40 7 5Z" />
        </g>
        <g id="runner">
          <ellipse rx="43" ry="3" cx="-30" cy="2" opacity=".28" />
          <path
            d="M-6-47 -21-24 -47-32"
            fill="none"
            stroke="#142f29"
            strokeWidth="10"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M-49-37l-5 11 4 7 6-13Z" fill="#effbcd" />
          <path
            d="M0-48 24-37 33-5"
            fill="none"
            stroke="#17342c"
            strokeWidth="11"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M27-7l4 8 19-1-1-4-13-4Z" fill="#fdfbe9" />
          <path
            d="M2-78 -19-69 -29-52M6-76 20-62 36-78"
            fill="none"
            stroke="#162e28"
            strokeLinecap="round"
            strokeWidth="7"
            strokeLinejoin="round"
          />
          <path d="M-11-55l-5 16 12 4 5-5 14 5 4-11-13-10Z" fill="#102b25" />
          <path d="M4-87l-1 11h9l6-15Z" fill="#723e29" />
          <circle cx="12" cy="-92" r="9" fill="#ae6952" />
          <path d="M3-86Q-3-106 18-101l6 6-12 1-2 8Z" fill="#112d24" />
          <path d="M-2-82 11-81Q19-74 10-59L6-48l-21-6 6-18Z" fill="currentColor" />
        </g>
      </defs>
      <rect width="700" height="780" fill="url(#sky)" />
      <circle cx="508" cy="366" r="113" fill="#e8f9ac" />
      <path fill="#a6ce9d" d="m0 420 142-78 124 80 108-38 67 17 92-55 49 20 118-77v330H0Z" />
      <path fill="#64966d" d="m0 312 155 65 155 92 82-37 23 5 130-51 48 9 107-57v319H0Z" />
      <path fill="#2d7158" d="M0 348q138 35 324 140l194-55 47 7 135-45v262H0Z" />
      <path fill="url(#ground)" d="M0 465q380-16 700 25v310H0Z" />
      <path fill="#204f3c" d="M0 408q96 67 300 85L0 586Z" />
      <g fill="#123f33">
        {Array.from({ length: 21 }, (_, i) => (
          <use
            key={i}
            href="#fir"
            transform={
              'translate(' +
              i * 12 +
              ' ' +
              (480 + Math.cos(i) * 6) +
              ') scale(' +
              (0.6 + 0.17 * Math.sin(i) - i / 43) +
              ')'
            }
          />
        ))}
      </g>
      <path
        d="M277 480C680 485 606 511 371 543S-3 658-146 800H640C180 672 389 590 547 541S608 483 277 480Z"
        fill="url(#track)"
      />
      {[0, 1, 2, 3].map((i) => (
        <path
          key={i}
          d={
            'M288 481 C' +
            (680 + i * 14) +
            ' 484 ' +
            (603 + i * 19) +
            ' 515 ' +
            (390 + i * 46) +
            ' 543 S' +
            (39 + i * 22) +
            ' 656 ' +
            (-71 + i * 175) +
            ' 800'
          }
          stroke="#ffe6bc"
          strokeWidth={i === 3 ? 3 : 2.3}
          fill="none"
        />
      ))}
      <path fill="#205a45" d="M700 474Q575 500 718 538ZM700 549Q340 623 510 681L700 752Z" />
      <g fill="#133f33">
        {[590, 629, 660, 702].map((x, i) => (
          <use
            key={i}
            href="#fir"
            transform={'translate(' + x + ' ' + (585 - i * 5) + ') scale(' + (i * 0.34 + 0.52) + ')'}
          />
        ))}
      </g>
      <path d="M700 594Q550 552 441 662L700 768Z" fill="#174636" />
      <use href="#runner" transform="translate(364 609) scale(.88)" color="#faead2" />
      <use href="#runner" transform="translate(246 677) scale(1.27)" color="#e0fd83" />
      <path d="M0 617q56-32 159-31-97 27-159 85ZM700 780l-190-64 190 25Z" fill="#0d392d" />
      <rect
        width="700"
        height="780"
        filter="url(#grain)"
        opacity=".105"
        style={{ mixBlendMode: 'overlay' }}
      />
    </svg>
  )
}
