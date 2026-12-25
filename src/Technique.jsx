import React, { useState } from 'react'
import { ExternalLink, Play } from 'lucide-react'
import { Body } from './later'
import Figure from './Figure'
import { muscleNames } from './catalog'
import videos from './videos.js'

const list = (muscles) => muscles.map((m) => muscleNames[m]).join(', ')

// Nothing is requested from YouTube until the person asks for the video.
function Video({ item }) {
  const [open, show] = useState(false)
  const { id, author } = videos[item.id]
  if (!open)
    return (
      <button className="video-open" onClick={() => show(true)}>
        <span className="video-play">
          <Play />
        </span>
        <span>
          <b>Видео с тренером</b>
          <small>{author}, YouTube</small>
        </span>
      </button>
    )
  return (
    <div className="video">
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`}
        title={'Видео · ' + item.name}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        allowFullScreen
        // The player refuses to start without knowing the site. Only the address of the site is sent.
        referrerPolicy="strict-origin-when-cross-origin"
      />
      <a href={'https://www.youtube.com/watch?v=' + id} target="_blank" rel="noreferrer">
        Открыть на YouTube
        <ExternalLink />
      </a>
    </div>
  )
}

export default function Technique({ item, children }) {
  return (
    <div className="technique">
      <div className="stage">
        <Figure item={item} />
      </div>
      <p className="tempo">{item.tempo}</p>
      <ol className="cues">
        {item.cues.map((cue) => (
          <li key={cue}>{cue}</li>
        ))}
      </ol>
      <div className="worked">
        <Body
          label={'Работают: ' + list(item.main)}
          tone={(m) => (item.main.includes(m) ? 'main' : item.help.includes(m) ? 'help' : null)}
        />
        <dl>
          <dt>Работают</dt>
          <dd>{list(item.main)}</dd>
          {item.help.length > 0 && (
            <>
              <dt className="helping">Помогают</dt>
              <dd>{list(item.help)}</dd>
            </>
          )}
        </dl>
      </div>
      {videos[item.id] && <Video key={item.id} item={item} />}
      {children}
    </div>
  )
}
