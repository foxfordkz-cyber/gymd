# Gymd diary API

The same HTTPS origin serves the app and `/api/` routes. Requests and responses use JSON. For all writes, including DELETE, use `Content-Type: application/json` and a same-origin browser request. API responses are private and never cached. Failures have shape `{"error":"…" }` with an HTTP status such as 400, 401, 403, 404, 409, 413, 415 or 429. Do not put credentials, invite codes, photographs or diary contents into URLs or logs.

## Session and enrollment

Set `OWNER_INVITE_HASH` to the 64 lowercase hex digits of the SHA-256 digest of a high-entropy, random invite. Use at least 32 bytes of randomness and hash the exact text the owner will enter. Keep the original invite private and store the digest as a Worker secret. Only an empty user table accepts that invite. After enrollment, remove the bootstrap secret. All later registration requires a fresh invitation from the owner.

| Route | Input or result |
| --- | --- |
| POST register | `{username,password,invite,name?}` → signed-in session |
| POST login | `{username,password}` → signed-in session |
| GET me | `{user,goals,aiConfigured}` when signed in, otherwise `{user:null}` |
| POST logout | `{}` → `{ok:true}` and invalidation of the current session |
| POST invites | Admin only. `{}` → `{invite,expiresAt}`. Single use, 24 hours, timestamp in UTC |

Logins use 3–32 ASCII letters, digits, underscores, dots or hyphens and are normalized to lowercase. Passwords use 10–128 characters. A display name can contain up to 48 characters. The API returns a user profile `{id,username,name,admin}`. Sessions use 14-day Secure, HttpOnly, SameSite=Strict cookies. The database stores hashes of session and invitation tokens. Login and registration share a fixed-window IP limit and login has a per-user limit. Session state and verifier parameters are in `server/index.js`. Use a unique long password. There is no automated password recovery.

## Visibility

- GET people returns `{people,shares}`. Each person has the profile fields plus `types`, the categories visible to the current viewer. Admins see all member names. A regular member sees themselves and members who shared data with them.
- Admins receive `shares` as an array of `{owner,viewer,types}`. POST shares with that shape to replace the categories shared from one person to another. Both IDs must exist and differ. An empty list removes that direction. Sharing is read-only and covers the selected categories across all dates. Admins can grant themselves access, so obtain agreement from each member before entering private information.
- Only `meals`, `sleep`, `weight` and `workouts` can be shared. Daily tasks and personal goals stay private to the account in this API. Access is private by default. To share mutually, submit both directions. Revocation takes effect on the next read. It cannot recall previously viewed or downloaded data.

## Diary

Use calendar dates `YYYY-MM-DD`, without time conversion. User and entry IDs are opaque strings.

| Route | Input or result |
| --- | --- |
| GET day?date=2026-12-23 | `{entries,types}` for one day |
| GET history?from=2026-12-01&to=2026-12-31 | Same shape, both endpoints inclusive, maximum 366 days |
| POST entries | `{type,date,...fields}` → `{entry}` with its id |
| PUT entries/:id | Full replacement with same type. Can change date. Send the original task in `previous` to reject stale edits with HTTP 409. Returns `{entry}` |
| DELETE entries/:id | Returns `{ok:true}` |
| PUT goals | Replace personal targets with `{kcal,protein,fat,carbs,sleep,weight,goal}`. Fields are optional, missing values clear the corresponding target. Returns `{goals}` |
| POST ai | Authenticated assistant. Uses only the current member's diary for coaching |

Reads accept an optional `owner` query parameter. Writes always target the signed-in account. `types` lists the visible shareable categories. The member's own entries also include private tasks. Weight and sleep are single daily values, so posting a second reading updates the existing one. Moving an existing reading onto an occupied day via PUT returns 409.

| Type | Fields |
| --- | --- |
| meals | `name, kcal, protein, fat, carbs, grams?, meal?`. Nutrition values are totals for the actual serving, macros in grams |
| workouts | `name, minutes?, sets?, reps?, kg?, note?` |
| sleep | `hours` greater than 0 and at most 24 |
| weight | `kg` greater than 0 and at most 1000 |
| tasks | `name, done?` with a boolean flag defaulting to false |

Send numbers as JSON numbers. Date and field validation lives in `server/shared.js`. Test locally under Node 24 with `node --test tests/backend.mjs`. Tests use in-memory SQLite, synthetic credentials and a stub assistant.

## Confirming a checklist

POST `plan` accepts a fresh UUID `requestId` per preview and 1–14 reviewed `tasks` with `date` and `name`. One transaction stores every task as incomplete. A retry with the same ID and identical contents doesn't duplicate the list. Conflicting content returns 409. The receipt retains a digest and request identifiers, without task text.
