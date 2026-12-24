import { json } from './shared.js'

const time = (ms) => new Date(ms).toISOString()

// Everything one person has written. Columns and tables are named one by one, so password data,
// sessions, invites, other people and settings of the installation can never slip in.
export async function exportData(db, user) {
  const [account, records, water, steps, feelings, pets, care] = await db.batch([
    db.prepare('SELECT username,name,created,goals FROM users WHERE id=?').bind(user.id),
    db
      .prepare('SELECT id,type,date,data,created FROM entries WHERE owner=? ORDER BY date,created,id')
      .bind(user.id),
    db.prepare('SELECT date,ml FROM water WHERE owner=? AND ml>0 ORDER BY date').bind(user.id),
    db.prepare('SELECT date,count,source,updated FROM steps WHERE owner=? ORDER BY date').bind(user.id),
    db.prepare('SELECT date,data FROM feelings WHERE owner=? ORDER BY date').bind(user.id),
    // The pet as it is, without a word about the other parent.
    db
      .prepare(
        `SELECT p.kind,p.name,p.born,p.wears,m.since,m.zone,m.foodless,
           (SELECT count(*) FROM pet_days WHERE pet=p.id) days
         FROM pet_parents m JOIN pets p ON p.id=m.pet WHERE m.owner=?`,
      )
      .bind(user.id),
    db
      .prepare('SELECT date,kind,count FROM pet_care WHERE owner=? ORDER BY date,kind,meal')
      .bind(user.id),
  ])
  const { username, name, created, goals } = account.results[0]
  return json({
    app: 'gymd',
    exportedAt: time(Date.now()),
    profile: { username, name, created: time(created) },
    goals: JSON.parse(goals),
    entries: records.results.map((row) => ({
      id: row.id,
      type: row.type,
      date: row.date,
      created: time(row.created),
      ...JSON.parse(row.data),
    })),
    water: water.results,
    steps: steps.results.map((row) => ({ ...row, updated: time(row.updated) })),
    ...(pets.results.length && {
      pet: { ...pets.results[0], foodless: !!pets.results[0].foodless, care: care.results },
    }),
    feelings: feelings.results.map(({ date, data }) => ({ date, ...JSON.parse(data) })),
  })
}
