import { Repeat } from 'lucide-react'
import { useState } from 'react'
import { putForm } from './offers.js'

// Why the grey numbers are what they are. When the sentence names another form, one tap puts it into the
// plan: `save` takes the new week and says whether it is stored. The sets of today stay as they are.
export function SetReason({ told, open, name, week, busy, save }) {
  const [placed, place] = useState(null)
  if (placed)
    return (
      <p className="lift-why" role="status">
        {`Теперь в плане «${placed.name}», ${placed.volume}. Сегодня доделай как есть.`}
      </p>
    )
  const step = told?.form && putForm({ week }, name, told.form)
  return (
    <>
      {told && open && <p className="lift-why">{told.reason}</p>}
      {step && (
        <button
          className="text-btn lift-form"
          disabled={busy}
          onClick={async () => {
            if (await save(step.week)) place({ name: told.form.name, volume: step.volume })
          }}
        >
          <Repeat />
          Поставить в план
        </button>
      )}
    </>
  )
}
