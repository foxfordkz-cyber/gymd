# Gymd

A Russian-language training and food diary for a small, invite-only group. Share meals with one person and workouts with another. Goals and checklists stay on your own account.

[Open Gymd](https://gymd.zerdeliportald.workers.dev) · [API](docs/api.md) · [Помощник и лимиты](docs/ai.md)

Choose **Попробовать демо без входа** for an in-memory profile. Demo changes disappear on reload.

<p>
  <img src="docs/screens/day.png" width="260" alt="Day view on a phone with calories, macros and quick actions" />
  <img src="docs/screens/sets.png" width="260" alt="Bench press log with a target, previous result and tick for every set" />
</p>

## A day in Gymd

- Pick a date from the calendar. Enter nutrition per serving or per 100 g, reuse a meal, or enter label calories. The app sums the stored portions.
- Log strength work set by set while you train. Each set shows the previous result and a target. One tap on the tick saves the target, or type your own weight and reps first. A rest timer starts after each set.
- The target repeats your last completed set. It adds one rep only after two identical completed sessions and never raises the weight by itself.
- Record duration, body weight and sleep. The 14-day view distinguishes missing data from zero.
- Paste a plan, review the proposed items and dates, then save the checklist in one transaction. Tick tasks off or move unfinished items to the next day.
- Ask the assistant about recent entries and goals. Gymd builds fresh context for every question from the signed-in person's diary.

## Privacy and limits

The first account needs a private bootstrap code and becomes administrator. Each subsequent registration requires a single-use invitation. The administrator can grant themselves or other members read access to selected categories for all dates. Agree on this before entering private information. Sharing in the other direction requires a second grant. Revocation blocks subsequent reads. It cannot erase copies already seen. The Cloudflare account operator controls the database. Data is not end-to-end encrypted. Automatic password recovery is unavailable.

The optional assistant sends the user's question and recent summary, plan text, or selected photo and description to Anthropic upon submission. Images are resized in the browser. Gymd stores confirmed meal values. It does not persist image files or assistant chats.

Calories calculated with the approximate 4/9/4 factors can differ from food labels. A photo cannot reliably reveal exact weight, cooking oil or every ingredient. Check estimates before saving. This tracker does not provide medical advice.

## Development

Requires Node.js 24 and npm. The client and API share one origin. Tests run on synthetic data with SQLite and mocked model responses.

```sh
npm ci
npm test
npm run build
```

Copy `wrangler.example.jsonc` to `wrangler.jsonc`. Run `npx wrangler d1 execute gymd-diary --local --file=schema.sql`. For a private test installation, generate a random owner code locally, as described in [the API guide](docs/api.md). Store only its SHA-256 digest in the ignored local file `.dev.vars` as `OWNER_INVITE_HASH`. Run `npm start` and open the localhost URL in a browser supporting Secure cookies on localhost. Use **По приглашению** with the original code.

## Deploy a separate installation

1. Sign in to Wrangler with your own Cloudflare account. Choose a unique Worker name. Copy the example configuration as described above.
2. Run `npx wrangler d1 create gymd-diary` and put the returned database ID in your local configuration. Keep the binding name `DB`.
3. Run `npx wrangler d1 execute gymd-diary --remote --file=schema.sql` and `npm run deploy`.
4. Generate a fresh owner code. Store **only the digest** in the Worker secret `OWNER_INVITE_HASH`. Register over HTTPS using the code and remove the bootstrap secret after registration.
5. Invite new members from **Участники и доступ**. Optionally add `ANTHROPIC_API_KEY` as a Worker secret and configure provider billing limits. Without it, manual entry, line-based plans and local summaries remain available.

## Contributing

The React client lives in `src/`. The Worker in `server/` checks permissions before returning diary data. Include tests for allowed reads, denied reads and revocation when changing access rules. Use synthetic examples in issues and tests. Never commit diary exports, codes or credentials.

See [Cloudflare's asset configuration](https://developers.cloudflare.com/workers/static-assets/binding/) and [OWASP session management guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).

## License

Original code uses the MIT license. See [Manrope license](public/Manrope-OFL.txt) and [dependency notices](public/notices.txt).
