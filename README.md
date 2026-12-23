# Gymd

A Russian-language training and food diary for a small, invite-only group. Share meals with one person and workouts with another. Goals and checklists stay on your own account.

[Open Gymd](https://gymd.zerdeliportald.workers.dev) · [Как начать](docs/start.md) · [API](docs/api.md) · [Помощник и лимиты](docs/ai.md)

Choose **Попробовать демо без входа** for an in-memory profile. Demo changes disappear on reload.

<p>
  <img src="docs/screens/day.png" width="260" alt="Day view on a phone with calories, macros and quick actions" />
  <img src="docs/screens/sets.png" width="260" alt="Bench press log with a target, previous result and tick for every set" />
  <img src="docs/screens/progress.png" width="260" alt="Strength progress for one exercise with a chart, best sets and records" />
</p>

## A day in Gymd

- Pick a date from the calendar. Enter nutrition per serving or per 100 g, reuse a meal, or enter label calories. The app sums the stored portions.
- Log strength work set by set while you train. Each set shows the previous result and a target. One tap on the tick saves the target, or type your own weight and reps first. A rest timer starts after each set.
- The target repeats your last completed set. It adds one rep only after two identical completed sessions and never raises the weight by itself.
- Repeat the last workout from the exercise sheet. It lists the same exercises in the same order and marks the ones already done today. Nothing is saved until you tick a set.
- Follow one exercise over the past year. **Динамика → Силовые** shows the best set, volume and an estimated one-rep maximum (Epley formula) for each day, and marks records.
- Record duration, body weight and sleep. The 14-day view distinguishes missing data from zero.
- Paste a plan, review the proposed items and dates, then save the checklist in one transaction. Tick tasks off or move unfinished items to the next day.
- Download all your own records as one JSON file from the profile menu.
- Ask the assistant about recent entries and goals. Gymd builds fresh context for every question from the signed-in person's diary.

## Privacy and limits

The first account needs a private bootstrap code and becomes administrator. Each subsequent registration requires a single-use invitation. The administrator can grant themselves or other members read access to selected categories for all dates. Agree on this before entering private information. Sharing in the other direction requires a second grant. Revocation blocks subsequent reads. It cannot erase copies already seen. The Cloudflare account operator controls the database. Data is not end-to-end encrypted. The administrator can create a one-time password reset code for a member. It lasts 24 hours, works once and signs the member out everywhere. An administrator can therefore take over any member's account, so choose one you trust. There is no reset for the administrator's own password.

The optional assistant sends the user's question and recent summary, plan text, or selected photo and description to Anthropic upon submission. Images are resized in the browser. Gymd stores confirmed meal values. It does not persist image files or assistant chats.

Calories calculated with the approximate 4/9/4 factors can differ from food labels. A photo cannot reliably reveal exact weight, cooking oil or every ingredient. Check estimates before saving. This tracker does not provide medical advice.

## On a phone

On Android, open the profile menu and choose **Установить на телефон**. On an iPhone, open the site in Safari, tap Share and choose **На экран „Домой“**. The installed app has its own sign-in.

A service worker stores the app's own files, so the app opens without a network and says that it is offline. It never stores diary data. New entries need a connection. If the network drops while a set is being saved, tick it again: the retry neither fails nor adds a second record.

## Development

Requires Node.js 24 and npm. The client and API share one origin. Tests run on synthetic data with SQLite and mocked model responses.

```sh
npm ci
npm test
npm run build
npx playwright install --only-shell chromium
npm run test:phone
npx playwright install webkit
npm run test:webkit
```

`test:phone` starts a local Worker with an empty database and runs Chromium at iPhone and Pixel sizes. One test takes two people through registration, sharing, revocation and a forgotten password. Set `CHROMIUM_PATH` to use a browser you already have.

`test:webkit` runs the same tests at iPhone size in the WebKit build that ships with Playwright. It uses a second local Worker over HTTPS, because WebKit drops the Secure session cookie on plain `http://localhost`. **Playwright WebKit is not Safari on an iPhone.** It shares Safari's engine, but it runs on Linux in CI. It does not check the iOS keyboard, zoom, camera, Home Screen app or file downloads. Those still need a check on a real iPhone.

Copy `wrangler.example.jsonc` to `wrangler.jsonc`. Run `npx wrangler d1 execute gymd-diary --local --file=schema.sql`. For a private test installation, generate a random owner code locally, as described in [the API guide](docs/api.md). Store only its SHA-256 digest in the ignored local file `.dev.vars` as `OWNER_INVITE_HASH`. Run `npm start` and open the localhost URL in a browser supporting Secure cookies on localhost. Use **По приглашению** with the original code.

## Deploy a separate installation

1. Sign in to Wrangler with your own Cloudflare account. Choose a unique Worker name. Copy the example configuration as described above.
2. Run `npx wrangler d1 create gymd-diary` and put the returned database ID in your local configuration. Keep the binding name `DB`.
3. Run `npx wrangler d1 execute gymd-diary --remote --file=schema.sql` and `npm run deploy`.
4. Generate a fresh owner code. Store **only the digest** in the Worker secret `OWNER_INVITE_HASH`. Register over HTTPS using the code and remove the bootstrap secret after registration.
5. Invite new members from **Участники и доступ**. To enable photo estimates and the assistant, store a long random value in the Worker secret `KEY_ENCRYPTION_SECRET`, then paste an Anthropic API key in the app under **Подключить Claude**. Set a spending limit at the provider. Without it, manual entry, line-based plans and local summaries remain available.

## Contributing

The React client lives in `src/`. The Worker in `server/` checks permissions before returning diary data. Include tests for allowed reads, denied reads and revocation when changing access rules. Use synthetic examples in issues and tests. Never commit diary exports, codes or credentials.

See [Cloudflare's asset configuration](https://developers.cloudflare.com/workers/static-assets/binding/) and [OWASP session management guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

## License

Original code uses the MIT license. See [Manrope license](public/Manrope-OFL.txt) and [dependency notices](public/notices.txt).
