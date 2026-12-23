# Gymd

A Russian-language training and food diary for a small, invite-only group. Share meals with one person and workouts with another. Goals and checklists stay on your own account.

[Open Gymd](https://gymd.zerdeliportald.workers.dev) · [Как начать](docs/start.md) · [API](docs/api.md) · [Помощник и лимиты](docs/ai.md)

Choose **Попробовать демо без входа** for an in-memory profile. Demo changes disappear on reload.

<p>
  <img src="docs/screens/day.png" width="260" alt="Day view on a phone: the training of the plan with its exercises, sets and repetitions already in place" />
  <img src="docs/screens/plan.png" width="260" alt="The week: seven days with a training or rest and things that repeat on chosen weekdays" />
  <img src="docs/screens/import.png" width="260" alt="A plan written by another AI, read into trainings with a weekday picker for each of them" />
</p>
<p>
  <img src="docs/screens/sets.png" width="260" alt="Bench press with the plates for 62.5 kg on the bar, big weight and repetition buttons and the previous result of every set" />
  <img src="docs/screens/technique.png" width="260" alt="Bench press technique: a moving figure, tempo, three cues and the working muscles" />
  <img src="docs/screens/muscles.png" width="260" alt="Muscle map that shows which muscles are still resting" />
</p>
<p>
  <img src="docs/screens/calendar.png" width="260" alt="A month as squares: trained days filled, planned ones outlined, missed ones dashed with a cross, two bars for calories and protein" />
  <img src="docs/screens/food.png" width="260" alt="Three products compared by the price of 100 g of protein, with the portion that closes the gap of the day" />
  <img src="docs/screens/body.png" width="260" alt="Body weight with its chart, measurements, water and sleep" />
</p>
<p>
  <img src="docs/screens/progress.png" width="260" alt="Weeks in a row, the strength chart of one exercise and personal records" />
</p>

## A day in Gymd

- One week that repeats. Choose any weekdays, take a ready program or build each day yourself, and the day opens with its exercises, sets and repetitions already in place. A missed training is offered on the next free day.
- Bring a plan from your own AI. **Вставить план от ИИ** copies a request with your days, aim, norm and recent sets, then reads the answer of ChatGPT, Claude or any other assistant: lists, tables, Russian or English names. Warm-up, cardio and cool-down stay in the training with their minutes. You choose one or more weekdays for every training before anything is saved. Reading happens on your device and needs no key.
- Without a plan the day opens with the muscles that have rested longest and offers the last training for them. One tap starts it and leads from one exercise to the next.
- The bar on the screen carries the plates to load for the chosen weight. A warm-up is worked out from the same number.
- Not sure how to do an exercise? **Как делать** shows a moving figure, the tempo, three cues and the working muscles over the set. A coach's video from YouTube loads only after a tap. 44 exercises have this, your own names work without it.
- The muscle map in **Тренировки**, **Упражнения** shows what worked today, two or three days ago, and what has rested. Tap a muscle to see its exercises.
- See the whole month as squares. Each one shows a training that was done, planned or missed, and two bars for the share of the calorie and protein goal. A training made up on another day of the week does not count as missed. A tap on a day opens its summary. The line above counts only recorded days.
- Pick a date from the calendar. Enter nutrition per serving or per 100 g, reuse a meal, or enter label calories. The app sums the stored portions.
- Open **Витамины и минералы** under the macros to see 18 nutrients of a day or of the last seven days against the reference intake for your sex and age, what is over the upper level, and which foods close the gaps within your calorie goal. The food values come from USDA FoodData Central and the reference intakes from Health Canada; the foods in a meal are guessed from its name, calories and macros, and the app shows that guess. It is an estimate, not a lab test.
- Meals you eat often wait under the food buttons: one tap writes the usual portion.
- Close the protein gap for less. **Чем добрать белок** compares the products you buy by the price of 100 g of protein, says how much to eat for the rest of the day and logs the portion with its cost. Prices and a weekly food budget are optional and stay private.
- Log strength work set by set while you train. Each set shows the previous result and a target. One tap on the tick saves the target, or type your own weight and reps first. A rest timer starts after each set.
- The target repeats your last completed set. It adds one rep only after two identical completed sessions and never raises the weight by itself.
- Repeat the last workout or start from a ready set of exercises. The list marks what is already done today. Nothing is saved until you tick a set.
- A set that beats everything before it opens a record screen. After the training, **Итог** adds up sets, weight and records and turns them into a picture to share. The picture holds no name, food or body weight.
- Follow one exercise over the past year. **Прогресс**, **Графики** shows the best set, volume and an estimated one-rep maximum (Epley formula) for each day, marks records and counts weeks in a row with a training.
- **Прогресс**, **Тело** keeps body weight, six measurements, water, [steps from a phone](docs/steps.md) and sleep with their history. A daily norm for adults is worked out from height, weight, age and training days (Mifflin–St Jeor).
- Things to do can repeat on chosen weekdays, for example stretching on Tuesday and Thursday.
- The 14-day view distinguishes missing data from zero.
- Paste a list of things to do, review the proposed items and dates, then save the checklist in one transaction. Tick tasks off or move unfinished items to the next day.
- Download all your own records as one JSON file from the profile menu.
- Ask the assistant about recent entries and goals. Gymd builds fresh context for every question from the signed-in person's diary. If the answer is a plan of the week, one button takes it to the same preview.

## Privacy and limits

The first account needs a private bootstrap code and becomes administrator. Each subsequent registration requires a single-use invitation. The administrator can grant themselves or other members read access to selected categories for all dates. Agree on this before entering private information. Sharing in the other direction requires a second grant. Revocation blocks subsequent reads. It cannot erase copies already seen. The Cloudflare account operator controls the database. Data is not end-to-end encrypted. The administrator can create a one-time password reset code for a member. It lasts 24 hours, works once and signs the member out everywhere. An administrator can therefore take over any member's account, so choose one you trust. There is no reset for the administrator's own password.

The request for another AI is shown in full before it is copied. It can hold age, height and weight, and it leaves the diary only if you paste it somewhere.

The optional assistant sends the user's question and recent summary, plan text, or selected photo and description to Anthropic upon submission. Images are resized in the browser. Gymd stores confirmed meal values. It does not persist image files or assistant chats.

Calories calculated with the approximate 4/9/4 factors can differ from food labels. A photo cannot reliably reveal exact weight, cooking oil or every ingredient. Check estimates before saving. This tracker does not provide medical advice.

## On a phone

On Android, open the profile menu and choose **Установить на телефон**. On an iPhone, open the site in Safari, tap Share and choose **На экран „Домой“**. The installed app has its own sign-in.

A service worker stores only the app's own files. It never stores diary data. Open Gymd and sign in online first. With browser storage and Web Locks available, you can log sets, exercises, weight, water, sleep, meals and task ticks offline. A clock marks each waiting entry. Tap **Ждут отправки** to review the queue.

The page keeps the active account ID and a separate queue per account in local storage. Pending writes can include the previous version needed to detect conflicts. Anyone with access to the unlocked browser profile may be able to read them. After an offline reload only pending entries are available. Clearing site data can lose them. The demo stays in memory.

Gymd sends entries in order on reconnect, reopening or signing back into the same account. Edits to a waiting workout keep its place. A rejected entry pauses the queue until you correct, retry or discard it. Confirmed entries leave the queue. Signing out warns before deleting that account's queue. Offline sign-out takes effect locally first and closes the server session when the app next connects. Photos, the assistant, sharing, account settings, goals, weekly decisions and food-day marks require a connection.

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

When upgrading an existing installation for steps, apply the additive `schema.sql` before rolling out the Worker. Existing shares do not include steps.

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

Original code uses the MIT license. The fonts are [Onest](public/Onest-OFL.txt) and [Sofia Sans](public/SofiaSans-OFL.txt) under the SIL Open Font License. The muscle map uses outlines from react-native-body-highlighter under MIT, see [dependency notices](public/notices.txt). Videos belong to their authors and play from YouTube.
