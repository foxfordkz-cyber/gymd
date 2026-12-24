// How long the capybara needs for what it does (petCapyMoves.css), in milliseconds. A tap, the way into the
// tub, the shake, lying down, standing up and the clap happen once. The others go round and round: this is one
// round, stop after a whole one and nothing jerks. `five` is not here, the paw waits for the hand.
export const LASTS = {
  hop: 2800,
  dip: 4600,
  shake: 1800,
  lie: 1700,
  down: 1700,
  eat: 5600,
  squat: 2600,
  walk: 1500,
  play: 5200,
  clap: 2400,
  lift: 2800,
  flip: 5000,
  purr: 2800,
}

// The movement that leads from one mood to the next, or null. In water it is glad, so it climbs in when
// it gets there and shakes itself when it comes out.
export const between = (was, is) => {
  if (was === is) return null
  if (is === 'glad') return 'dip'
  if (was === 'glad') return 'shake'
  return is === 'bored' || is === 'ill' ? 'down' : null
}
