# Gymd diary API

The same HTTPS origin serves the app and `/api/` routes. Requests and responses use JSON. For all writes, including DELETE, use `Content-Type: application/json` and a same-origin browser request, except for the bearer-only phone route below. API responses are private and never cached. Failures have shape `{"error":"…" }` with an HTTP status such as 400, 401, 403, 404, 409, 413, 415 or 429. Do not put credentials, invite codes, photographs or diary contents into URLs or logs.

## Session and enrollment

Set `OWNER_INVITE_HASH` to the 64 lowercase hex digits of the SHA-256 digest of a high-entropy, random invite. Use at least 32 bytes of randomness and hash the exact text the owner will enter. Keep the original invite private and store the digest as a Worker secret. Only an empty user table accepts that invite. After enrollment, remove the bootstrap secret. All later registration requires a fresh invitation from the owner.

| Route | Input or result |
| --- | --- |
| POST register | `{username,password,invite,name?,adult:true,agree:true,consent,lang}` → signed-in session. `consent` is the date in `src/consent.js`, `lang` the language of the text, `ru` or `kk`. A missing tick returns 400, another date or language 409 |
| POST login | `{username,password}` → signed-in session |
| GET me | `{user,goals,aiConfigured,pushKey,resets,rules,agreed}` when signed in, otherwise `{user:null}`. `pushKey` is the public key for reminders, `null` when the site has no `VAPID_PRIVATE_KEY`. `resets` are the times when a code changed the password, those of the last 90 days and always the latest one, `rules` is the date of the valid text, `agreed` the time of the consent or `null` |
| PUT consent | `{adult:true,agree:true,consent,lang}` → `{ok:true}`. For members from before the rules. The first answer to a text is kept with its time |
| POST faults | `{kind,screen,version,browser}` → `{ok:true}`. A fault of the site itself, in the few words of `src/faultWords.js`. Anything else returns 400. 20 a day for one member |
| POST problems | `{words,version,browser}` → `{ok:true}`. Up to 600 characters in the member's own words, five a day |
| GET faults | Admin only. `{problems,faults}`. A message has `{id,name,at,words,version,browser}` and stays 90 days, a fault `{date,kind,screen,version,browser,count}` without a person, 30 days |
| DELETE problems | Admin only. `{id}` → `{ok:true}` |
| DELETE account | `{password}` → `{ok:true}`. Deletes the member with every record, share, key, device and session. A wrong password returns 403, the only administrator with other members 409 |
| POST logout | `{}` → `{ok:true}` and invalidation of the current session |
| POST invites | Admin only. `{}` → `{invite,expiresAt}`. Single use, 24 hours, timestamp in UTC |
| PUT password | `{current,password}` → `{ok:true}`. Signs out the member's other sessions |
| POST resets | Admin only. `{user}` with another member's ID → `{code,expiresAt}`. Single use, 24 hours. A new code replaces the previous one |
| GET ai-key | Admin only. `{configured,source,hint?}`. `source` is `site`, `cloudflare` or `null`. `hint` is the last four characters |
| PUT ai-key | Admin only. `{key}` → the same status with `warning`. Checks the key with one short request to Anthropic, then stores it encrypted. A refused key returns 400, a failed check 503, and the previous key stays |
| GET ai-cost | Admin only. `{today,limit,days,month,limits}` in dollars. `days` are sums of 30 days, `month` is what everybody and the person with the largest sum have used since the first of the month, `limits` the limits of a month. No names and no IDs |
| PUT ai-limits | Admin only. `{person,all}` in dollars from 0 to 1000, `person` not above `all` → the same as GET ai-cost |
| DELETE ai-key | Admin only. `{}` → status after removing the key saved on the site |
| POST reset | `{username,code,password}` without a session → `{ok:true}`. Signs the member out everywhere and ends the keys that write steps |

Logins use 3–32 ASCII letters, digits, underscores, dots or hyphens and are normalized to lowercase. Passwords use 10–128 characters. A display name can contain up to 48 characters, control, invisible and direction marks are taken out. The API returns a user profile `{id,username,name,admin}`. Sessions use Secure, HttpOnly, SameSite=Strict cookies that expire 14 days after the last day of use. The database stores hashes of session and invitation tokens. Login and registration share a fixed-window IP limit and login has a per-user limit. Session state and verifier parameters are in `server/index.js`. Use a unique long password. A wrong user name, a wrong code and an expired code all return the same 403. No route returns the Claude key. A link `/#invite=CODE` opens registration with the code filled in. Browsers do not send the part after `#` to the server. Reset codes are stored as digests in the `invites` table under a `reset:` key that registration never matches. There is no reset for the administrator's own password.

## Visibility

- GET people returns `{people,shares,asks}`. Each person has the profile fields plus `types`, the categories visible to the current viewer. Admins see all member names. A regular member sees themselves and members who shared data with them.
- Everybody else receives in `shares` who may read the own diary, `{owner,viewer,name,username,types}`. Admins receive `shares` as an array of `{owner,viewer,types}`. POST shares with that shape changes them. Only the owner of a diary can open it: for the own diary the list replaces the old one at once. The administrator may send it for somebody else. Then categories that are missing close at once, and new ones become a question to the owner, `{ok:true,asked:["sleep"]}`, at most five times a day for one pair. The owner sees it in `asks`, `{owner,viewer,name,username,admin,types}`, and answers with POST shares and `add:true`: then `types` are added to what is open at that moment, and an empty list is a no. A member can only name somebody who is known by a share, a question or as the administrator, everybody else returns 404. Both IDs must exist and differ. An empty list removes that direction. Sharing is read-only and covers the selected categories across all dates.
- Only `meals`, `sleep`, `weight`, `workouts` and `steps` can be shared. Daily tasks and personal goals stay private to the account in this API. Access is private by default. To share mutually, submit both directions. Revocation takes effect on the next read. It cannot recall previously viewed or downloaded data.

## Diary

Use calendar dates `YYYY-MM-DD`, without time conversion. User and entry IDs are opaque strings.

| Route | Input or result |
| --- | --- |
| GET day?date=2026-12-23 | `{entries,types}` for one day |
| GET history?from=2026-12-01&to=2026-12-31 | Same shape, both endpoints inclusive, maximum 366 days |
| POST entries | `{type,date,...fields}` → `{entry}` with its id |
| PUT entries/:id | Full replacement with same type. Can change date. Send the original meal, task or workout in `previous` to reject stale edits with HTTP 409. With the original weight record in `previous` only the changed values are written, so measurements added on another device stay. Repeating an update that is already stored succeeds. Returns `{entry}` |
| DELETE entries/:id | Returns `{ok:true}` |
| PUT goals | Change personal targets `{kcal,protein,fat,carbs,sleep,weight,water,steps,perWeek,budget,foods,goal,week,weekSince,course,habits,about,ease}`. Only the given fields change, `null` clears one. The lists `foods`, `habits` and `week` are replaced as a whole. Send the lists the change started from in `previous`, for example `{foods,previous:{foods}}`, to reject a stale copy with HTTP 409. `week` is `null` or seven slots from Monday, each `null` or `{name,lifts:[{name,sets,reps,sec?,volume?,note?,part?,minutes?}]}` with up to 30 lifts. `sec: true` means that `reps` holds seconds, up to 10000, `volume` (60 characters) keeps the words of the plan such as `3 × 8–12 на ногу`, `note` (240 characters) keeps rest and advice. `part` is `warm`, `cardio` or `cool` for a warm-up, cardio or a cool-down: such a row has `sets: 1, reps: 1`, optional `minutes` up to 1440 and a `note` up to 500 characters, and it is not counted among the 30 lifts. A day holds up to 40 rows in total. `weekSince` is the first date the plan counts from. `course` is a plan that changes from week to week and lies over `week`: `{since,week,weeks,until?,kinds:[{name,title?,days,lines:[{from,to,lift}]}],steps?:[{from,to,count}],note?}` with up to 52 weeks. It stands on `week` from the Monday of `since` on, a line counts from week `from` through `to` on the weekdays of its kind. Its `lift` is a row like the ones above that may also have `stages:[{sec,kmh?,up?,way?}]` for a treadmill, with one or two numbers for the speed and the incline in percent, or `moves:[{name,tip?,sec?,reps?,sides?}]` for stretches and joints. Pages from before this field neither read nor change it. `ease` lies over the week of `course`, not under it. `habits` holds up to 20 `{id,name,days,since}` with weekdays 0–6. `about` is `{sex,born,height,aim}` for the daily norm. The body is limited to 200 KB, and a change that keeps colliding with another device gives 409. `budget` is money for food a week in tenge. `foods` holds up to 30 products `{name,price?,grams?,piece?,protein,fat,carbs}` with the price and weight of a pack, the weight of one piece and nutrition for 100 g. `packs` holds up to 200 scanned labels `{code,name,kcal,protein,fat,carbs,grams}` for 100 g with the last portion. A meal sent with such a label in `pack` puts it first in this list. Other members never get it. The assistant gets the names and the nutrition of these products when a question is about usual food, never the code. Returns `{goals}` |
| PUT water | Set the water of one day with `{date,ml}`, a whole number from 0 through 20000. Returns `{entry}`. History shows it to those who may read `meals` |
| PUT feeling | How a training felt and how the next day is: `{date,after?,morning?,pain?}` with `after` one of `easy`, `right`, `hard`, `skip`, `morning` one of `strong`, `soso`, `empty`, `skip` and `pain` one of `neck`, `shoulder`, `elbow`, `wrist`, `back`, `hip`, `knee`, `ankle`. One row a day, the given answers are added to it, `null` takes one back. Returns `{entry}`. History returns the rows as `feelings` beside `entries`, only to their owner: no category and no role opens them |
| PUT steps | Set a manual daily total with `{date,count}` → `{entry}`. The optional daily goal `goals.steps` is a positive integer up to 200000 |
| GET steps/keys | `{keys:[{id,name,created}]}`, creation time in Unix milliseconds |
| POST steps/keys | `{name?}` → `{device:{id,name,created},key}`. Name up to 40 characters, five active keys per member, 12 creation attempts per hour |
| DELETE steps/keys | `{id}` → `{ok:true}`. Only the creator can revoke a key |
| GET export | `{app,exportedAt,profile,goals,water,steps,feelings,entries}`, and `pet` for somebody who has one, with all records of the signed-in member, for all dates. It never includes password data, sessions, invites, access settings, other members or settings of the installation |
| GET barcode?code=3017620422003 | A packaged food by its 8, 12, 13 or 14 digits with a right check digit → `{status:1,product:{code,name,kcal,protein,fat,carbs,grams},incomplete,warning}` for 100 g, or 404 with `{status:0}`. Numbers that are missing are `null`. The Worker asks Open Food Facts and sends nothing but the digits. 60 calls in 15 minutes per member |
| POST ai | Authenticated assistant, `mode` is `meal`, `plan`, `coach`, `norm` or `week`. Uses only the current member's diary for coaching. `week` takes `{date,text,days,place}` and returns `{days:[{days,name,lifts}],things,note}` without saving anything |

### Weight and weekly review

`PUT goals` accepts optional `pace` in percent per week alongside `weight` in kilograms. The server derives the direction from the latest weight. Loss allows 0.25, 0.5 or 0.7 and gain allows 0.1, 0.25 or 0.4. An unchanged weight uses zero. The optional `until` (`YYYY-MM-DD`, up to 1098 days ahead) is the day of the goal and needs a `weight`. With it `pace` may be any value up to the fastest one of the direction, but it has to lead from about today's weight to the goal on that day; without `pace` the server counts it. `null` removes the date. A patch without `until` keeps it, and moves it to the first possible day when a new weight cannot be reached in time. Send `{foodDay:{date,complete}}` with true, false or null to mark one day or restore automatic detection. The private goal fields `foodDays`, `weightSince` and `review` are managed by the server.

Send `{decision:{end,kcal,accept}}` as a separate goals patch. The server recalculates the proposal for the signed-in account and checks the exclusive end date and energy before recording the decision. A stale or invalid decision returns 409. Weekly boundaries on the server use UTC+5. `POST ai` with `{mode:"norm",date}` returns `{mode,answer}` for the current review. The server calculates the facts. See [calculation and limitations](weight.md).

`{decision:{undo:true}}` brings back the norm from before an accepted proposal, for seven days and while the norm was not changed since, otherwise 409. The private goal `ease` holds `{since,until,light?,places?}`, a week with half the sets or a pause for places that hurt. It lies over `week`, which stays as it is. A lift of `week` may carry `kg`, the weight to begin with.

Reads accept an optional `owner` query parameter. Session writes always target the signed-in account. `types` lists the visible shareable categories. The member's own entries also include private tasks. Weight and sleep are single daily values, so posting a second reading updates the existing one. Moving an existing reading onto an occupied day via PUT returns 409.

### Offline replay

Session requests can send `X-Gymd-Account` with the expected signed-in user ID. A missing session or a different account returns 401 before the operation, including on `me` and `logout`. This precondition cannot select an account or replace the session cookie. It protects a waiting write when another tab changes the cookie.

Replay a meal, task or workout creation with the original `clientId` and identical body. After a lost response, recover the entry this way before applying a later edit. Use its ID and `previous` for PUT. DELETE now also accepts `{previous}` for these three types. A changed date or content gives 409. A missing entry gives 404, so a repeated deletion needs no further action. Omitting `previous` keeps the original deletion behavior.

Weight and sleep use the existing daily upsert. Water uses an absolute daily total. These writes do not have version checks. After an offline launch without history the client reads the water total before adding the queued glasses, then retries with that same total. The original calendar date travels with every write. A 400 or 409 pauses replay for review. Goals, including `decision` and `foodDay`, never enter the queue.

| Type | Fields |
| --- | --- |
| meals | `name, kcal, protein, fat, carbs, grams?, meal?, price?`. Nutrition values are totals for the actual serving, macros in grams. `price` is what the serving cost in tenge. Other members never receive it, even with access to meals |
| workouts | `name, minutes?, note?, sec?` and either `setsData` or the original `sets?, reps?, kg?`. `sec: true` means that `reps` holds seconds, `sec: false` that it holds repetitions of an exercise which is usually done for a time. `note` is for its writer only: other members receive an empty one |
| sleep | `hours` greater than 0 and at most 24 |
| weight | At least one of `kg` greater than 0 and at most 1000 and the measurements `waist`, `chest`, `hips`, `arm`, `leg`, `neck` in centimeters. A second record on the same date adds to the first |
| tasks | `name, done?` with a boolean flag defaulting to false |

Send numbers as JSON numbers. Date and field validation lives in `server/shared.js`. Test locally under Node 24 with `node --test tests/backend.mjs`. Tests use in-memory SQLite, synthetic credentials and a stub assistant.

## Pet

[What the pet feels and why](pet.md). Every request takes `date`, the day that the phone shows, and `zone`, its IANA time zone, in the query of GET and in the body of the others. Without them the place of the request decides. Every answer is the one of GET.

| Route | Purpose |
| --- | --- |
| GET pet | `{pet,invites}`, or `{pet:null,invites,gone}`. An invitation is `{id,name,kind,from:{id,name}}`. `gone` is a removed pet that can still be brought back, `{id,name,kind}` or `null`. 120 requests per hour |
| POST pet | Start one with `{name,kind,invite?}`: a name of 1 to 24 characters, `kind` is `cat` or `capy`, `invite` the ID of a person who shares a diary with this one in either direction. Or `{back:id}` for a removed pet. HTTP 409 with a pet |
| PUT pet | Any of `{name,kind,wears,rest,foodless,invite}`: `wears` an earned thing or `null`, `rest` 1 to 14 days from today or 0 to end it, `foodless` true or false for this person, `invite` an ID or `null` to take it back |
| POST pet/answer | `{id,yes}` for an invitation. HTTP 409 with an own pet |
| DELETE pet | Leave. Of two people each keeps a copy, the pet of one person is removed for 30 days and then deleted. With `{id}` a second tap can not remove the copy |
| POST pet/care | `{kind:"stroke"}`, `{kind:"play"}` or `{kind:"feed",meal}` with the ID of a meal of today. 80 requests per hour |

`pet` holds `{id,kind,name,born,stage,days,next,things,wears,needs,mine,strong,mood,wish,parents,today,rest,visit,foodless,calm,waiting}`. `needs` are joint and go from 1 to 3, `mine` is the own half from 0 to 5, `null` is not judged. Of the other person it holds the name, the ID and `written`, and `today` holds only what the shares allow. An administrator gets nothing more than anybody else. The numbers of a diary are added up in the Worker and are not in the answer.

## Reminders

`goals.reminders` holds `{training,food,weight,pet}`, each `{on,at}` with a time from `07:00` to `21:30` in steps of half an hour. `pet` also has `daily`, and it may be missing: then the stored one stays. The field is optional and private like the other goals: other members and the assistant never receive it, the export contains it. The phones are kept apart from it, in the table `devices`.

| Route | Input or result |
| --- | --- |
| GET device | `{on}`: whether this session has a phone that said yes |
| PUT device | `{endpoint,lang,zone}` → `{on:true}`. `endpoint` is the address of a Web Push subscription at Google, Mozilla, Apple or Microsoft, other hosts are refused. `lang` is `ru` or `kk`, `zone` an IANA time zone. Five phones per member, 30 calls per hour |
| DELETE device | `{}` → `{on:false}` |
| POST device/test | `{}` → `{ok:true}`. Sends a trial to this phone at once, 10 per hour |
| GET reminder | `{lang,reminders:[{kind,title,text}]}`: what the service worker shows after a push. It does not extend the session |

A push message is empty. The push service learns the address of the phone, the address of this site and the time, nothing about the diary. The Worker signs the request with VAPID (RFC 8292), the public key is worked out from the secret. An address never appears in an answer or in the export.

A clock (the Durable Object `Clock`) wakes every 15 minutes while at least one phone wants reminders. It is wound up by `PUT device` and `GET device`. A cron trigger that calls `scheduled` works as well, both together send nothing twice. A run reads all phones with one query and their day with a second one. A reminder is sent within 45 minutes after its time, once a day for every phone, never between 22:00 and 07:00 in the zone of the phone. Somebody whose pet sends messages gets two a day at most on all phones together, three hours apart: a reminder that would come too early waits up to an hour and a half, otherwise it falls out. The pet speaks alone, once a day. It is marked before it is sent, so a run that breaks off can lose one but never repeats it. HTTP 404 and 410 delete the phone, any other failure is tried twice more. A phone belongs to its session: signing out, a new password and an expired session end its reminders.

## Phone steps

Follow the [phone setup guide](steps.md). Use HTTPS and `POST /api/steps/device` with `Authorization: Bearer <key>` and `Content-Type: application/json`. No cookie or Origin is required. A supplied Origin must match. The server issues a random key once, stores its SHA-256 digest and accepts it only here. Session endpoints reject Authorization headers. Never put an owner, key or query string in the URL.

Send one total `{"date":"2026-12-22","count":6200}` or a batch such as the following.

```json
{"days":[{"date":"2026-12-21","count":0},{"date":"2026-12-22","count":6200}]}
```

Both inputs accept whole numbers from 0 through 200000 and calendar dates through today in UTC+13, so that travellers can record their own day. One request contains 1–31 distinct days. An invalid day rejects the entire batch. A key allows 30 requests per fixed 15-minute window, including failed validation. The body limit is 256 KiB. For Life Dashboard the route accepts `{"source":"health_connect","daily_totals":[{"date":"2026-12-22","steps":6200}]}` and acknowledges a test ping without writing. It discards intervals and metadata.

The last received phone total replaces the previous phone total for that date. Manual entries always win, even a zero. All accepted uploads return only `{"ok":true}`, including when a manual entry prevented a change. The separate `steps` grant exposes daily totals only. The owner's history also shows `source` (`manual` or `device`). The export lists `{date,count,source,updated}` with UTC timestamps, without device keys. Deleting the user cascades to steps and keys.

## Logging strength sets

POST `entries` can save an exercise while a session is in progress. For example,

```json
{
  "type": "workouts",
  "date": "2026-12-23",
  "name": "Squat",
  "clientId": "ed8e63c9-2955-4e25-8c82-1fabe8dad52a",
  "setsData": [
    {"kg": 0, "reps": 12, "done": true},
    {"kg": 22.5, "reps": 8, "done": true},
    {"kg": 25, "reps": 6, "done": false}
  ]
}
```

- Send 1–20 ordered sets, each with `kg`, `reps` and a boolean `done`. A completed set requires a weight in kilograms from 0 through 5000 and an integer repetition count from 1 through 10000. In a planned set with `done: false`, either or both numbers can be explicitly `null`. The API keeps blank rows such as `{"kg":null,"reps":null,"done":false}` in their original positions. Zero kilograms means a bodyweight exercise and stays distinct from an unentered weight.
- A set may say how hard it was: `feel` is `easy`, `right`, `hard` or `failed`. With `failed` send `aim`, the repetitions that were planned, more than `reps`: `{"kg":60,"reps":8,"done":true,"feel":"failed","aim":12}` is 8 of 12. When nothing came out, `reps` is `null` and `done` is `false`. `feel: null` means no mark and is not stored. If a PUT leaves `feel` out, the marks of `previous` stay where they still fit, so a page from before the marks does not delete them. Other members never receive `feel` and `aim`.
- With `setsData`, the server derives `sets` from completed sets only. It can be zero. The top-level `kg` and `reps` describe one set when all completed sets match. Otherwise both are null. For the example, `sets` is 2 and both summary values are null. Use the array for exact loads and repetitions. Older workouts keep their original shape.
- A record without `sec` is read by the catalogue: planks are seconds, other exercises are repetitions. Records of exercises that became timed later come back with `inReps: true`. The server adds this mark when it reads them, it never stores it.
- Generate a fresh optional `clientId` UUID once per new workout. Meals and tasks accept it too. Retry a lost response with the same ID and identical payload. This returns the existing entry without inserting a duplicate. A different payload or a replay after editing or deleting the workout returns 409. IDs are scoped to the current account. Omitting the key creates a new entry on every POST.
- Use the returned `entry.id` for edits. PUT the updated workout with the original returned entry in `previous`. If the original date or saved data changed, reload the diary and reconcile after a 409. A deleted or foreign entry returns 404.

## Confirming a checklist

POST `plan` accepts a fresh UUID `requestId` per preview and 1–14 reviewed `tasks` with `date` and `name`. One transaction stores every task as incomplete. A retry with the same ID and identical contents doesn't duplicate the list. Conflicting content returns 409. The receipt retains a digest and request identifiers, without task text.
