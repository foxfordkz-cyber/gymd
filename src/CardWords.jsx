import React from 'react'
import { ChevronDown } from 'lucide-react'
import { lang } from './lang'

// The words of a coaching card. They come in both languages from the card itself, so the dictionary of the
// site leaves them alone (`translate="no"`).
export const wordsOf = (card) =>
  lang === 'kk' ? { ...card.kk, ...card.kkTask } : { ...card.ru, ...card.task, ...card.ru }
// «[card-id]» in a text is a link for the program.
export const plain = (text) => {
  const clean = text.replace(/\s*\[[a-z0-9-]+\]/g, '').trim()
  return clean[0].toUpperCase() + clean.slice(1) + (/[.?…]$/.test(clean) ? '' : '.')
}

// Never more than the card can prove.
const PROOF = {
  strong: 'Проверено в исследованиях.',
  fair: 'Есть отдельные исследования, их немного.',
  practice: 'Это опыт тренеров, больших исследований нет.',
}

export const Sources = ({ card }) => (
  <details className="card-sources">
    <summary>
      Откуда это
      <ChevronDown />
    </summary>
    <p>{PROOF[card.proof]}</p>
    <ul>
      {card.sources.map(({ title, author, year, url }) => (
        <li key={url}>
          <a href={url} target="_blank" rel="noreferrer" translate="no">
            {title}
          </a>
          <small translate="no">{[author, year].filter(Boolean).join(', ')}</small>
        </li>
      ))}
    </ul>
  </details>
)
