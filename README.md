# Gymd

A training and food diary for the phone, for a small group of people who invite each other. It works for a person who gains muscle with barbells or on a pull-up bar and for a person who loses weight, and counts for each of them separately.

[Open Gymd](https://gymd.zerdeliportald.workers.dev) · [Как начать](docs/start.md) · [How the norm is counted](docs/weight.md) · [Every number and its source](docs/numbers.md) · [Обычные порции](docs/portions.md) · [API](docs/api.md) · [Помощник и лимиты](docs/ai.md)

The interface is in Russian or in Kazakh (**Қазақша** on the first page), never mixed on one screen. **Попробовать демо без входа** opens a made-up diary in memory, its changes disappear on reload.

<p>
  <img src="docs/screens/day.png" width="200" alt="The day of a person who lifts: a barbell with a plate for every training of the week and the exercises of the plan" />
  <img src="docs/screens/bodyweight.png" width="200" alt="The day of a person who trains without weights: a pull-up bar with a band for every training of the week" />
  <img src="docs/screens/cards.png" width="200" alt="The day as pictures: a plate with what was eaten, water, a road of steps, the night and the scales" />
  <img src="docs/screens/together.png" width="200" alt="The week of two people who walk the same road" />
</p>
<p>
  <img src="docs/screens/food.png" width="200" alt="The plate of the day with rings for protein, fat and carbohydrates" />
  <img src="docs/screens/suggest.png" width="200" alt="A dinner put together from what is left of the day" />
  <img src="docs/screens/builder.png" width="200" alt="A meal put together by tapping foods, with portions in grams" />
  <img src="docs/screens/vitamins.png" width="200" alt="Vitamins and minerals of the day as a basket, and the foods that close the gaps" />
</p>
<p>
  <img src="docs/screens/sets.png" width="200" alt="Bench press with the plates for 62.5 kg on the bar and the previous result of every set" />
  <img src="docs/screens/technique.png" width="200" alt="Bench press technique: a moving figure, tempo, three cues and the working muscles" />
  <img src="docs/screens/goal.png" width="200" alt="The way to the weight goal on scales, with the weight the plan expects today" />
  <img src="docs/screens/money.png" width="200" alt="Money for food as ten coins and a receipt" />
</p>
<p>
  <img src="docs/screens/plan.png" width="200" alt="The week: seven days with a training or rest" />
  <img src="docs/screens/muscles.png" width="200" alt="A muscle map that shows which muscles are still resting" />
  <img src="docs/screens/calendar.png" width="200" alt="A month as squares: trained, planned and missed days" />
  <img src="docs/screens/progress.png" width="200" alt="Weeks in a row and personal records" />
</p>
<p>
  <img src="docs/screens/story-week.png" width="200" alt="The story of a week: seven days with the training and the plate of each" />
  <img src="docs/screens/story-training.png" width="200" alt="The muscles of the week, and the lifted weight in cars" />
  <img src="docs/screens/story-food.png" width="200" alt="Seven plates of the week" />
  <img src="docs/screens/story-sleep.png" width="200" alt="The nights of the week as a street, the windows are lit where the sleep was long enough" />
</p>

## What it does

**Training**

- One week that repeats, on any weekdays. The day opens with its exercises, sets and repetitions in place. A missed training is offered on the next free day.
- **Вставить план от ИИ** copies a request with your days, aim and recent sets, then reads the answer of ChatGPT, Claude or any other assistant: lists, tables, Russian or English names, warm-up and cardio with their minutes. The reading happens on the device and needs no key.
- Sets are logged one by one with the previous result beside them. The target repeats the last completed set, adds one repetition after two identical sessions and never raises the weight by itself.
- **Как делать** shows a moving figure, the tempo, three cues and the working muscles for 80 exercises. 40 of them need no weight, among them a crow pose, a handstand, squats and lunges with empty hands, Australian pull-ups and slow work for the wrists and the neck. A squat in a plan of push-ups is drawn without the barbell.
- Planks, hangs and whatever a plan counts in seconds are done for a time: **Засечь** counts the set down and keeps the seconds that were held. Warm-up and cardio have their own timer in minutes.
- Records, an estimated one-rep maximum (Epley formula) and weeks in a row for one exercise or all of them.

**Food**

- A meal is put together by tapping foods, typed by hand, read from a photo or repeated with one tap from the meals eaten often.
- The barcode of a package fills in its calories, protein, fat and carbohydrates from Open Food Facts. A label typed once is found by its code from then on, offline too.
- **Что съесть** offers a plate for what is left of the day in calories, protein and vitamins.
- 18 vitamins and minerals for a day or a week against the reference intake for sex and age, what is over the upper level and which foods close the gaps. Food values come from USDA FoodData Central, reference intakes from Health Canada. The foods in a meal are guessed from its name, and the app shows that guess.
- **Чем добрать белок** compares products by the price of 100 g of protein. A weekly food budget is optional and stays private.

**The norm learns from the diary**

- The start is the Mifflin–St Jeor formula. After two weeks of records the app compares what was eaten with what the scales did and proposes a step of 50 to 150 kcal, which the person accepts or not.
- It holds back when the weight only swings with water, after an illness, near the lowest safe intake and when strength falls. [The method, its sources and its limits](docs/weight.md) are written down, together with simulated diaries that test it.

**Every day**

- Water, [steps from a phone](docs/steps.md), sleep, weight and six measurements, set with a slider or typed exactly.
- Every week becomes a story: pages with the muscles, records, plates, weight, nights, steps and money of these seven days, and a picture to share that leaves out food, weight and money.
- **Что дальше** reads the last week against the goal and gives one sentence, three numbers and one next step with a button. A road to 1 June shows the plan, the real weight and an honest range. After a training and on the next day it asks with one tap how it went. When nothing moves for weeks it names the reason with its numbers and shows the change before and after. Every change needs a tap and can be undone. [The rules and their sources](docs/coach.md) are written down.
- Things to do that repeat on chosen weekdays, and a pasted list that becomes a checklist after a preview.
- **Вместе** shows the week of two people on one road, if both have opened their trainings to each other.
- An optional assistant answers questions about the diary. All own records can be downloaded as one JSON file.

## Privacy and limits

The first account needs a private bootstrap code and becomes administrator. Each subsequent registration requires a single-use invitation. It asks for 18 years or more and for the consent to a short text about the data, which can be read without an account at `/#rules`. A new diary is closed for everybody. Only its owner can open it: the administrator can ask, the answer is given on the owner's phone. The request shows the login next to the name, because a name can be anything. The owner can close it at any time. Revocation blocks subsequent reads. It cannot erase copies already seen. The Cloudflare account operator controls the database. Data is not end-to-end encrypted, so the administrator can technically read it there. The administrator can create a one-time password reset code for a member. It lasts 24 hours, works once, signs the member out everywhere and ends the keys that write steps. With the new password the administrator could read the diary and open it, so the member is told at the next sign-in when that was and who may read the diary now. A person can delete the own account with everything in it. Copies of the database keep it until they are replaced. There is no reset for the administrator's own password.

The request for another AI is shown in full before it is copied. It can hold age, height and weight, and it leaves the diary only if you paste it somewhere.

The optional assistant sends the user's question and recent summary, plan text, or selected photo and description to Anthropic upon submission. Images are resized in the browser. Looking up a barcode sends only its digits to Open Food Facts, from the server. Gymd stores confirmed meal values. It does not persist image files or assistant chats.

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

`npm run deploy` upgrades an existing installation in the only safe order. It builds the site, applies `schema.sql`, asks the database whether every table and column has arrived, and only then uploads the Worker. The first step that fails stops the rest. New code on an old database would still open the diaries, but nobody could register, close an access or reset a password. `npm run deploy -- --local` rehearses the same steps with the local database and uploads nothing. Existing shares do not include steps.

Reminders on the phone are off until the installation has a key. Apply `schema.sql`, run `node tools/pushKey.mjs | npx wrangler secret put VAPID_PRIVATE_KEY`, copy the lines `durable_objects` and `migrations` from `wrangler.example.jsonc` to your `wrangler.jsonc` and deploy. The private key goes straight to Cloudflare and is never shown. [How reminders work](docs/api.md#reminders).

## Deploy a separate installation

1. Sign in to Wrangler with your own Cloudflare account. Choose a unique Worker name. Copy the example configuration as described above.
2. Run `npx wrangler d1 create gymd-diary` and put the returned database ID in your local configuration. Keep the binding name `DB`.
3. Run `npm run deploy`. It makes the tables first and then uploads the site.
4. Generate a fresh owner code. Store **only the digest** in the Worker secret `OWNER_INVITE_HASH`. Register over HTTPS using the code and remove the bootstrap secret after registration.
5. Invite new members from **Участники и доступ**. To enable photo estimates and the assistant, store a long random value in the Worker secret `KEY_ENCRYPTION_SECRET`, then paste an Anthropic API key in the app under **Подключить Claude**. Set a spending limit at the provider. Without it, manual entry, line-based plans and local summaries remain available.

## Contributing

The React client lives in `src/`. The day and the sets of a training are in its first file. Screens that people open less often arrive later, `src/later.jsx` lists them. `tests/firstPart.mjs` fails when the first file grows too much, `node tools/speed.mjs dist` measures a build on a slow phone. The Worker in `server/` checks permissions before returning diary data. Include tests for allowed reads, denied reads and revocation when changing access rules. Use synthetic examples in issues and tests. Never commit diary exports, codes or credentials.

See [Cloudflare's asset configuration](https://developers.cloudflare.com/workers/static-assets/binding/) and [OWASP session management guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

## License

Original code uses the MIT license. The fonts are [Onest](public/Onest-OFL.txt), [Sofia Sans](public/SofiaSans-OFL.txt) and [Fira Sans Extra Condensed](public/FiraSans-OFL.txt) under the SIL Open Font License. The muscle map uses outlines from react-native-body-highlighter under MIT, see [dependency notices](public/notices.txt). Videos belong to their authors and play from YouTube.
