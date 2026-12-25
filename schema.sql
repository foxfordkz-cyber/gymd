-- Apply with wrangler d1 execute ... --file schema.sql. Existing data survives re-application.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  admin INTEGER NOT NULL DEFAULT 0 CHECK (admin IN (0, 1)),
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  goals TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(goals)),
  created INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS single_admin ON users(admin) WHERE admin = 1;

CREATE TABLE IF NOT EXISTS sessions (
  hash TEXT PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);

CREATE TABLE IF NOT EXISTS invites (
  hash TEXT PRIMARY KEY,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS invite_expiry ON invites(expires);

CREATE TABLE IF NOT EXISTS shares (
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  viewer TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  types TEXT NOT NULL CHECK (json_valid(types) AND json_type(types) = 'array'),
  PRIMARY KEY (owner, viewer),
  CHECK (owner <> viewer)
);
CREATE INDEX IF NOT EXISTS shares_by_viewer ON shares(viewer);

CREATE TABLE IF NOT EXISTS entries (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('meals','workouts','sleep','weight','tasks')),
  data TEXT NOT NULL CHECK (json_valid(data)),
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS entry_dates ON entries(owner, date, created);
CREATE UNIQUE INDEX IF NOT EXISTS daily_measurements ON entries(owner, date, type)
  WHERE type IN ('sleep','weight');

-- How much a member drank on a day.
CREATE TABLE IF NOT EXISTS water (
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  ml INTEGER NOT NULL,
  PRIMARY KEY (owner, date)
);

-- How a person feels after a training and on the next day. Private: no share ever reads it.
CREATE TABLE IF NOT EXISTS feelings (
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  data TEXT NOT NULL CHECK (json_valid(data)),
  PRIMARY KEY (owner, date)
);

CREATE TABLE IF NOT EXISTS request_limits (
  bucket TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS request_expiry ON request_limits(expires);

CREATE TABLE IF NOT EXISTS ai_usage (
  bucket TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ai_expiry ON ai_usage(expires);

-- Settings of the whole installation. Secret values are encrypted by the Worker.
CREATE TABLE IF NOT EXISTS settings (
  name TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS plans (
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id TEXT NOT NULL,
  hash TEXT NOT NULL,
  attempt TEXT NOT NULL,
  PRIMARY KEY (owner,request_id)
);

CREATE TABLE IF NOT EXISTS steps (
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  count INTEGER NOT NULL CHECK (typeof(count) = 'integer' AND count BETWEEN 0 AND 200000),
  source TEXT NOT NULL CHECK (source IN ('manual','device')),
  updated INTEGER NOT NULL,
  PRIMARY KEY (owner,date)
);

CREATE TABLE IF NOT EXISTS step_keys (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hash TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS step_keys_by_owner ON step_keys(owner);

-- Phones that said yes to reminders. A phone leaves together with its session. `endpoint` is the
-- secret address of the phone at its push service, `state` the last reminder of every kind.
CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session TEXT NOT NULL UNIQUE REFERENCES sessions(hash) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  site TEXT NOT NULL,
  lang TEXT NOT NULL CHECK (lang IN ('ru','kk')),
  zone TEXT NOT NULL,
  created INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(state))
);
CREATE INDEX IF NOT EXISTS devices_by_owner ON devices(owner);

-- What the questions to Claude cost: tokens and millionths of a dollar for a person and a day. No question
-- and no answer is stored.
CREATE TABLE IF NOT EXISTS ai_costs (
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  asked INTEGER NOT NULL,
  input INTEGER NOT NULL,
  cached INTEGER NOT NULL,
  output INTEGER NOT NULL,
  cost INTEGER NOT NULL,
  PRIMARY KEY (owner, date)
);
-- The limit of the month adds up everybody before every answer.
CREATE INDEX IF NOT EXISTS ai_costs_by_date ON ai_costs(date, cost);

-- A question to the owner of a diary: may this viewer read it? Nothing is open before the owner says yes on
-- an own phone, and every answer takes the row away.
CREATE TABLE IF NOT EXISTS share_asks (
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  viewer TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  types TEXT NOT NULL CHECK (json_valid(types) AND json_type(types) = 'array'),
  created INTEGER NOT NULL,
  PRIMARY KEY (owner, viewer),
  CHECK (owner <> viewer)
);
CREATE INDEX IF NOT EXISTS share_asks_by_viewer ON share_asks(viewer);

-- When a code of the administrator has changed the password. The person sees it at the next sign-in.
CREATE TABLE IF NOT EXISTS password_resets (
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  PRIMARY KEY (owner, at)
);

-- What a person has agreed to: the date that names the text in src/consent.js, the tick for 18 or older and
-- when. A new text asks again, the old answer stays.
CREATE TABLE IF NOT EXISTS consents (
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version TEXT NOT NULL,
  adult INTEGER NOT NULL CHECK (adult = 1),
  at INTEGER NOT NULL,
  PRIMARY KEY (owner, version)
);

-- Faults of the site itself. What kind, on which screen, in which version and browser, and how often on that
-- day. Nobody is named, and no word, food or number of a diary is here.
CREATE TABLE IF NOT EXISTS faults (
  date TEXT NOT NULL,
  kind TEXT NOT NULL,
  screen TEXT NOT NULL,
  version TEXT NOT NULL,
  browser TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (date, kind, screen, version, browser)
);

-- «Сообщить о проблеме»: the own words of a person, sent on purpose.
CREATE TABLE IF NOT EXISTS problems (
  id TEXT PRIMARY KEY,
  owner TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  at INTEGER NOT NULL,
  words TEXT NOT NULL,
  version TEXT NOT NULL,
  browser TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS problems_by_owner ON problems(owner);
