# PopCamps — Project Context for Claude

## What this project is
PopCamps (popcamps.one) is a Washington state summer camp directory. Parents search for camps by city, age, and date range. The owner is not a developer — always explain changes clearly before making them.

## Rules — read these first
- **The app is a single file**: all of its code lives in `index.html`. No separate JS or CSS files for the app, ever.
- **Two exceptions:**
  1. **`404.html`** (Session 40, P's decision of Dec 16, 2026). GitHub Pages shows it for an address that doesn't exist. No script, no analytics; it links home. Its styles are copies of `index.html`'s (colors, font, top bar, logo, `.state`, `.btn`): change them there, change them here.
  2. **Generated pages** (Session 41, P's decision of Dec 21, 2026): `camps/`, `summer-camps/`, `static/` and `sitemap.xml`, all written by `node site-pages/generate.mjs` from the live database and `index.html`'s own code. **Never edit them by hand**: change `index.html` or the generator and run it again. They show only what the live site shows, with the same labels. A published address never changes (`site-pages/pages.json`). A page is removed only with P's yes, camp by camp.
- **Refreshing generated pages:** after every batch that has run, and at least weekly. Ask P each week before pushing a refresh: one line on what changed, then P's yes (P's decision of Dec 21, 2026; to be revisited after a few clean weeks). A removed page or a new city page always needs P's yes. Run the full test suite before every push of generated pages, weekly refreshes included. If any test fails, don't push.
- **No build tools**: No npm, no webpack, no frameworks. CDN links only. The page generator is a plain Node script with no packages; nothing is built when the site is deployed.
- **Never delete or replace anything** (files, database rows, settings, scheduled tasks) without P's explicit yes.
- **Show every change (current vs new) and wait for P's yes before editing.** Push only after P approves.
- **Commit only files you name.** Never use git add -A or git add .
- **Backups live in `~/Documents/popcamps-backups/`, never inside this repo.** They contain parent data.
- **Never use the Supabase secret key** in frontend code.
- **Always read the file before editing** — never guess at line numbers or content.
- **Explain every change before making it** — owner is not a developer.

## Tech stack
- Frontend: `index.html` (single file, all inline CSS + JS)
- Database: Supabase (PostgreSQL)
- Deployment: GitHub Pages → custom domain `popcamps.one`
- Analytics: Google Analytics G-BRKG5LF4QF, with events: search, save_camp, add_to_calendar, visit_camp_website, sign_up, list_your_camp, claim_your_camp. All go through the `track()` helper; never send names, emails or children's details. Search sends only a listed city, "(any)" or "(other)".
- GitHub repo: https://github.com/Camps2026/popcamps
- Local repo: `~/Documents/campquest/`

## Pushing to GitHub (auto-push is OFF)
- `.claude/settings.json` has an auto-push hook, but it never fires. It checks whether an edited file's path starts with `/Users/phannipasathiennoppakao/documents/campquest` (lowercase "d"). The real path uses "Documents". Mac folders ignore case, but this text check doesn't, so it never matches, and its errors are hidden.
- Treat auto-push as off. After P approves, commit only the approved files and push by hand. Don't change `settings.json` without P's yes.

## Supabase (publishable — safe for frontend)
- URL: `https://ikhvkrbwwnapeofqpxdb.supabase.co`
- Publishable key: `sb_publishable_YPY0o2fRbGoDP1CBFoZb-A_11ucDenw`
- `camps`: 1,111 rows as of Dec 11, 2026 (921 standard, 153 sub-programs, 37 umbrellas). The site shows standard + umbrella cards; sub-programs appear inside their umbrella. 407 exact duplicate rows were removed on Nov 24, 2026.
- 2027 data lives in `camp_seasons` (1,075 rows) and `camp_sessions` (549 rows) as of Dec 11, 2026.
- `camps` keys: the primary key is (camp_name, id), plus a separate rule that `id` is unique on its own (`camps_id_key`, added Nov 24, 2026). Other tables point at `camps.id`.
- Row-level security (RLS) is ON for every table.
- The `listing_status` column of `camps` is not used by the site. Don't build on it.
- Owner edits to hours, ages and dates go to the 2027 tables (`camp_seasons`, `camp_sessions`) through review: the owner sends a request, an admin approves it on the admin page.
- Rule change, run by P on Dec 1, 2026 (`~/Documents/popcamps-backups/2026-12-01/sql/owner-rules-2026-12-01.sql`, undo: `.UNDO.sql`). Live rules since then:
  1. Only admins update `camps` (owners no longer can; their edits go through review).
  2. Edit requests only from the camp's owner (`auth.uid() = user_id` and a `camp_owners` row for that camp).
  3. Admins can delete `camp_sessions` rows.
  The rules before the change are saved in `~/Documents/popcamps-backups/2026-12-01/sql/owner-rules-2026-12-01.BEFORE.txt`.
- The site reads `notes` on camp_seasons ('Full 2027 schedule posted') and camp_sessions ('Drop-in'). Don't stop loading notes without replacing those two uses.

## Supabase tables
- `camps` — main camp listings. Policy: anyone can read; only an admin can update (since Dec 1, 2026); nobody can add or delete through the website key.
- `camp_owners` — links `auth.users.id` to `camps.id` (plain integer, no FK). Policy: each user sees only their own ownership rows; owners are added only by P in the dashboard.
- `site_admins` — stores admin user_id. Policy: a signed-in user can see only their own admin row; nobody can add admins through the website key.
- `camp_edit_requests` — staging table for owner edits pending admin review. Policy: a camp's owner can submit requests for that camp and see their own; admins see all and are the only ones who can update them (since Dec 1, 2026). Since Session 37 (D-5, run Dec 17, 2026): an owner's request must have `status = 'pending'`. Requests carry the sender's email as `edits.owner_email` (shown on the review page, never applied).
- `user_profiles` — stores parent user name, email, zip. Policy: each parent can read and change only their own rows.
- `user_children` — stores children profiles per parent user. Policy: each parent can read and change only their own rows.
- `user_schedules` — stores camps added to each child's calendar. Policy: each parent can read and change only their own rows. Since Session 35 (Dec 15, 2026) also `session_id` (the 2027 session picked, `camp_sessions.id`, emptied if that session is deleted) and `camp_name` (the name when added, 200 at most); no repeat of child + camp + dates + session (`user_schedules_child_camp_dates_session_key`, NULLS NOT DISTINCT).
- `user_saved_camps` — stores saved/favorited camps per user. Policy: each parent can read and change only their own rows. Since Session 35 also `camp_name` (200 at most).
- `camp_seasons` — one row per camp per year (2027 onward): status, schedule note, hours/price if different, registration fields, source_url, check timestamps. 1,075 rows for 2027 as of Dec 11, 2026: 994 `not_posted`, 79 `partial`, 2 `confirmed`. Unique (camp_id, season_year); deleted automatically if its camp is deleted. Policy: anyone can read; only admins (site_admins) can add or change; nobody can delete through the website key.
- `camp_sessions` — one row per session (real start_date/end_date, optional label, ages, hours, price). 549 rows as of Dec 11, 2026. Checks: end ≥ start, ages 0–21 (decimals allowed), min ≤ max. Policy: same as camp_seasons, plus admins can delete (since Dec 1, 2026).
- `user_own_plans` — a parent's own plans in My calendar that aren't camps (Session 42; created on the live database Dec 23, 2026, ~13:50 PT, by P's reviewer: `~/Documents/popcamps-backups/2026-12-23/sql/session42-2-own-plans-2026-12-23.sql`, undo `session42-3-…UNDO.sql` not run). One row per child: `child_id`, `title` (200, not blank), `start_date`, `end_date` (not before the start), `notes` (1,200). The child must belong to the same parent (`user_own_plans_child_same_parent_fkey`); deleted with the child or the login. Policy "Own plans": each parent can read and change only their own rows; signed-out visitors have no access at all (an error 42501, not an empty list).
- Storage bucket: `camp-photos` (public, unused — photo upload feature removed). Dec 1, 2026: `~/Documents/popcamps-backups/2026-12-01/sql/storage-lockdown-2026-12-01.sql` was written (removes the two broad camp-photos storage rules, limits the bucket to images ≤ 2 MB; undo: `.UNDO.sql`). Written; check the work log for whether it was run.
- Camp photos (display only, Dec 1, 2026): `PHOTOS_ENABLED` near the top of the script in `index.html` is `false`, so the site never asks for `camp_photos`. Turn it on only after the `camp_photos` table exists (draft: `camp-photos-table-DRAFT.sql`; plan: `~/Documents/popcamps-sweep/PHOTOS_PLAN.md`, 6 photos per camp).
  - Rules before photos are turned on (decided by P, Dec 22, 2026):
    - Copyright: the camp must own each photo or have the right to share it, and give PopCamps permission to show it on its listing.
    - Children: a camp's parent photo release often covers only the camp's own site and social media, so "we have releases" is not enough. Default rule: no recognizable children. Only the place, activities from behind or at a distance, the logo, or staff who agreed.
    - Required checkbox when sending a photo: "I own this photo or have the right to share it, anyone recognizable in it has given permission (from a parent for anyone under 18), and PopCamps may show it on this listing. I can ask for it to be removed at any time."
    - P approves every photo before it goes live. Any removal request (including from a parent) is handled quickly.
    - Remove location (GPS) data from every file. No children's names in captions.
    - Before turning photos on: update the Privacy and Terms pages and have an attorney review the final wording. Stay on free plans (Supabase free storage).

## camps table key columns
| Column | Description |
|---|---|
| `id` | bigint; part of the primary key (camp_name, id) and unique on its own (`camps_id_key`) |
| `camp_name` | Name of the camp |
| `camp_type` | One of 9 types (`TYPE_CHOICES` in `index.html`, used by every form): Sports, Arts, STEM, Outdoor / Nature, Music, Dance, Cooking, Academic, Variety; or two joined, e.g. "STEM, Arts" (21 rows) |
| `city_state` | e.g. "Seattle, WA" |
| `display_type` | `standard`, `umbrella`, or `sub-program` |
| `parent_camp_id` | For sub-programs: stores the `camp_name` of the parent umbrella |
| `session_dates` | 2026 dates as free text, e.g. "Jun 22–26, Jun 29–Jul 3" (no year). Don't change it; 2027+ dates go in `camp_sessions` |
| `hours` | e.g. "9am–3pm" |
| `age_min` / `age_max` | Age range in years; decimals allowed (e.g. 3.5) |
| `website_url` | Camp website (all HTTPS, verified clean as of Mar 31, 2026) |
| `description` | Optional camp description (added for owner portal) |
| `owner_updated_at` | Timestamptz — set when owner edits are approved; drives "Updated" badge |

## How Claude works with Supabase directly

Claude reads the database with the publishable key (read-only). Claude never writes to it directly.

### Reading data (uses publishable key — read-only, safe)
Claude runs `curl` commands against the Supabase REST API to query any table. Examples:
```
curl "https://ikhvkrbwwnapeofqpxdb.supabase.co/rest/v1/camps?select=id,camp_name&city_state=eq.Seattle, WA" \
  -H "apikey: sb_publishable_YPY0o2fRbGoDP1CBFoZb-A_11ucDenw" \
  -H "Authorization: Bearer sb_publishable_YPY0o2fRbGoDP1CBFoZb-A_11ucDenw"
```

### Changing data
Database changes are made only through reviewed SQL batch files that the owner approves.

### What to just say to Claude
- "Add a new camp called X in Seattle for ages 6–12, runs Jun 9–13, website is..."
- "Update the website URL for Camp ABC to..."
- "Change the session dates for Pedalheads Bothell to..."
- "Delete camp ID 123"
- "Find all camps with no session dates"
Claude will write a SQL batch file, explain it, and wait for your yes before you run it.

### For bulk additions or schema changes
Claude will provide copy-paste SQL for the Supabase SQL Editor (supabase.com → project → SQL Editor).

## Formspree form endpoints
- List Your Camp: `https://formspree.io/f/mdapagpg`
- Claim Your Camp: `https://formspree.io/f/xqegeqgl`

## Admin user
- user_id: `db121d42-e139-4e4d-ab01-ab360c7010ed` (inserted into `site_admins`)
- Login: magic link via the "Camp Owner Login" section on the Portal page

## How to approve a camp owner claim
(Changed in Session 32: anyone can sign up with someone else's email, so never add the row before the person has shown the address is theirs.)
1. Claim arrives by email. Check that the person works at the camp.
2. Supabase → Authentication → Users: search for their email **first**.
3. **Not there:** "Invite User" → enter their email. Wait until they reply from that address that they opened the link.
4. **Already there:** someone may have signed up with their address.
   - Ask them to use "Forgot your password?" on the site, set a new password, and reply from that address.
   - Then end every older sign-in of that account, in the Supabase SQL editor (run by P's reviewer after P's yes): `delete from auth.sessions where user_id = '<their user_id>';` Refresh tokens don't expire on their own, so waiting is not enough.
   - Then wait one hour, so any access token already issued has run out.
5. Copy their `user_id` from the users list.
6. Table Editor → `camp_owners` → Insert Row: `user_id` + `camp_id`
7. Done — owner can log in and edit

## How to check registered users
- Supabase → Authentication → Users (shows email, signup date, last login)
- Table Editor → `user_profiles` (shows full name, zip code)

## Testing
- Use **MCP Chrome DevTools** to visually verify changes on mobile before and after edits
- Always test at 390x844 mobile viewport (iPhone size)
- Use `mcp__chrome-devtools__emulate` + `mcp__chrome-devtools__take_screenshot` to check layout
- Use `mcp__chrome-devtools__evaluate_script` to force-show UI states
- The test kit (`tests-site/`, `./run.sh`) measures with the site's real font (Session 39a): a copy of Plus Jakarta Sans and its licence in `tests-site/fonts/`, answered by `harness.mjs` in place of Google Fonts. A new font, weight or Google Fonts address on the site must be added there too; until then every test fails, on purpose

## Current site state (as of Nov 24, 2026)
- Title: `PopCamps | Washington Summer Camp Directory` (the home page's; other screens have their own since Session 39)
- H1 (home headline): `Find your kid's summer camp`, with `Across Washington State` under it
- og:title / twitter:title: `PopCamps — Washington Summer Camp Directory`
- og:description: `Find the best summer camps in Washington state. Filter by age, type, and dates.`
- og:image: `https://popcamps.one/og-image-2027.png` (Session 40: 1200×630, under 300 KB, designed by P's reviewer, approved by P), with `og:image:width` / `height`, `og:image:alt`, `twitter:image:alt`, `og:site_name`. Icons (Session 40, P chose "A · Day camp" from the camp-scene icon board): iPhone home screen `apple-touch-icon.png` (180×180, the full scene, square corners, no transparency: the iPhone rounds them); browser tab `favicon.svg` (the board's simplified version for 16 and 32 px: mint sky, mountain, meadow, deep green P, rounded corners). The old tab icon (teal P on #143430) is in `~/Documents/popcamps-backups/2026-12-18/session40-removed/favicon.svg`
- SEO: meta description (≤155 characters), canonical, Open Graph, Twitter Card, Schema.org (one `WebSite` block, since Session 40), sitemap all in place. `og:url` and the structured data's url end with "/", like the canonical. Update the sitemap's `lastmod` with each release
- Hero banner: yellow pill "2027 camp dates being added now" (commit a7669d0)
- 2027 no-results message: an empty search with 2027 dates shows "Most camps' 2027 dates are not yet on PopCamps. We're adding them as they're announced. Search without dates to browse all camps." (wording since Session 38). Every other empty search still shows "No camps match your filters" (commit a7669d0)
- "2027 dates posted" switch (Session 19, Dec 9, 2026): in the Filters panel after Dates, off by default. When on, it shows only camps whose 2027 season has dates (`getCampSeason().status === 'dates'`; with a date range, a 2027 session in it), hides the "2027 dates not yet on PopCamps" section, and the count reads "N camps · with 2027 dates posted". Age uses the camp's overall 2027 age range, as search always has (per-session age matching is planned for after launch). Clear all and the chip turn it off
- Footer: dark green — "Listings updated weekly for summer 2027. Always confirm dates and details on the camp's own website." · © (this year) PopCamps · Privacy policy · Terms and conditions + disclaimer line
- My calendar page (Session 20, Dec 9, 2026): every one of the 13 summer weeks (Jun 7 – Sep 3, 2027) is its own row, plus any other week a camp runs; an empty week is its own dotted box with "Find camps" for that week ("Open for everyone" in All kids); nothing collapses any more. Mon–Sun visible on both mobile and desktop, camp blocks stay within rows, icons removed from blocks, dates show in camp blocks on mobile. Entry pop-up: Save first, then "View camp page" and "Remove from calendar" (red) as outlined buttons and a small quiet "Add to Google / Apple Calendar" button. Add-camp sheet: the "registered?" question is heading-sized; buttons "Not yet, I'll register later" / "Yes, I'm registered". Overlap (Session 21): in one child's view, an overlapping camp shows the overlap icon + "Overlap" at the card's top left and the registered badge stays top right; All kids unchanged (children top left, the small overlap icon just left of the badge)
- Page addresses (Session 22, Dec 10, 2026): every screen has its own address after the "#": home has none; results `#search?city=…&age=…&from=…&to=…&type=…&loc=…&near=1&name=…&posted=1&care=1&meals=1&overnight=1&new=1` (only filters in use); `#camp-<camps.id>` (camp, umbrella or program); `#contact-<id>`; `#calendar`, `#saved`, `#family`; `#owners`, `#owners-add`, `#owners-change`, `#owners-change-<id>`; `#privacy`, `#terms`, `#admin-login` as before; `#admin` / `#owner` only after sign-in. Never a child, name or email. Refresh stays on the screen; Back/Forward step through screens (results come back with the same cards loaded and scroll); a filter change only rewrites the address. Back closes the top open window first (sheets, date sheet, phone Filters, menu, photo viewer); closed with ✕ it leaves no extra step. `#calendar` / `#saved` / `#family` opened signed out from a link, refresh or Back open the log-in window, then that screen (a menu tap: no window). A removed camp's link shows "This camp isn't listed anymore" + "Search camps". Supabase sign-in addresses (`#access_token=…`) are left alone. All in the "PAGE ADDRESSES" block of the script (`routeSoon` / `routeSettle` / `applyRoute`). Analytics unchanged; GA4's "page changes based on browser history events" setting decides whether screen changes count as page views
- Usability fixes (Session 23, Dec 11, 2026; branch `build1-session23-usability-fixes`, merged into main in cb9ecc3 and pushed): owner dashboard shows "Your last changes were not published…" when the latest edit request was rejected (gone after a new send); P's Reject asks "Reject these changes?" first; the add-to-calendar window warns when a child is outside the camp's (or session's) ages, still preselecting the usual child; owners and P are sent to the dashboard only right after signing in (`ARRIVED_BY_SIGNIN_LINK`, read before `createClient`, or a sign-in on a signed-out page) or at `#owner` / `#admin`, and reach it from the menu ("Camp dashboard" / "Review edits")
- No price asked of owners (Session 24, Dec 11, 2026; branch `build1-session24-hide-price`, merged into main in ad14609 and pushed): `OWNER_ASKS_PRICE = false` near `PHOTOS_ENABLED` hides the dashboard's Price field and keeps `price_text` out of every owner request. The column, the approve step and the review page's "Price" row are kept for later
- Should-fix round (Session 25, Dec 11, 2026; branch `build1-session25-should-fix`, merged into main in 61fd5c6 and pushed): the footer's year is computed; a used or expired emailed link opens "This link doesn't work anymore" with a new reset link and, for camp owners, the `#admin-login` form (`LINK_PROBLEM`, read before `createClient`); "Confirm new password"; closing "Set a new password" signs out; login and password messages stay until something is typed; the age warning sits under the child picker (a session's own under the sessions); the review page links each camp and shows its ID; an age search leaves out camps with no ages (4 as of Dec 11: 1724, 1725, 1919, 1920); Log out shows home at once and signs out this device only; one camp-type list (`TYPE_CHOICES` / `typeOptions`)
- Logo (Session 26, Dec 11, 2026; branch `build1-session26-logo`, merged into main in adb6097 and pushed): "Pop" is teal `--teal` #0F9A85 (3.18:1 on the top bar; logo only, never for text), "Camps" unchanged. The letters of "Pop" hop once when the page loads, on mouse hover and on keyboard focus (`startLogoHop`, `m-hop`), never with reduced motion. On a dark background "Pop" would be #3FD1B8 (the tab icon used it until Session 40; nothing on the site does now). The button's name is "PopCamps"; its separate letters are hidden from screen readers
- Camp page sessions by week (Session 27, Dec 12, 2026; branch `build1-session27-sessions-by-week`, merged into main in 65cdb08 and pushed): from 20 sessions on (`GROUP_SESSIONS_FROM`; 5 camps as of Dec 12: 1, 71, 1310, 1311, 1882) the list is one closed row per week that opens its programs (`weekRows`, `toggleWeek`, classes `wk-btn` / `wk-list`; `.week-row` belongs to the owner dashboard) and the header says "8 weeks, 73 programs". Under 20: the plain list and "N sessions" (rows; before: date ranges). A session belongs to the week it starts in (`weeksOfRange`: a Saturday or Sunday start goes to the next Monday's week); inside a week, dates show after the ages only when they aren't the week row's ("Ages 14–17 · Jul 10–23 · 2 weeks"). Age, grade and date ranges never split across lines (`keepRanges`)
- My family without children (Session 28, Dec 12, 2026; branch `build1-session28-family-empty`, merged into main in 710520e and pushed): the site's empty box (`.state`) with "No children yet" and a green "+ Add a child". It is the page's one add-child button in the wrapper `#profile-add`; `renderProfileChildren` switches the look, and with children the wrapper has no class or style
- City search: custom autocomplete dropdown (replaced native datalist — works on mobile)
- Camp owner portal: LIVE — magic link login, edit form, admin review queue (photo upload removed)
- Admin review page: LIVE — approve/reject edits before they go live
- "Updated" badge: appears on camp cards within 30 days of owner-approved edit
- Privacy Policy page: LIVE (`page-privacy`)
- Terms and Conditions page: LIVE (`page-terms`)
- Legal text corrected (Session 29, Dec 12, 2026; branch `build1-session29-legal-text`, merged into main in cd34ed5 and pushed): both pages say only what PopCamps does. When sign-in, storage, providers, backups or camp photos change, update both pages, their "Last updated" date and `session29-legal`
- Passwords (Session 31a, Dec 12, 2026; branch `build1-session31a-password-8`, merged into main in 024b21b and pushed): a new password needs at least 8 characters, in the page (sign-up and "Set a new password") and in Supabase (set to 8 by P). Change both together. Logging in never checks the length
- Sign-in that ended (Session 31, Dec 13, 2026; branch `build1-session31-signin`, merged into main in 0fc3356 and pushed): every parent save goes through `saveToAccount`, which checks the sign-in first (`stillSignedIn`) and again when no row changed, because the database then reports no error. So a new update or delete there needs `.select()`, and an update passes `true` (isChange). Logged out or another person logged in, in another tab: `signInEnded` clears the screen. `clearAccountScreen` is the one place that forgets the signed-in person (Log out, Clear my data, `signInEnded`). Only the tab opened from the reset link asks for a new password (`ARRIVED_BY_RESET_LINK`, read before `createClient`). Hearts tapped while signed out (`_guestHearts`, page memory only) are stored at sign-up or log-in
- Security round (Session 32, Dec 13, 2026; branch `build1-session32-security`, merged into main in c984ae9 and pushed):
  - The Supabase code is pinned: supabase-js 2.120.0 with its fingerprint (`integrity`). The browser refuses any other file, and without it the site can't start. To update: choose an exact version, take `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@<version>/dist/umd/supabase.js`, compute `curl -s <address> | openssl dgst -sha384 -binary | base64`, change the version and the fingerprint together, try it in a real browser, and run the full suite. Look for a new version every few months
  - Sign-up and "Set a new password" refuse a password from a known data leak (`passwordLeaked`, Have I Been Pwned: only 5 characters of its SHA-1 code are sent). No answer in 3 seconds or any problem: the parent goes on
  - `signInProblem` also knows 'many' (too many tries) and 'unknown' (no owner login for this email)
  - Length limits (`maxlength`): child 40, note 1,000, camp name 120, description 2,000, web addresses 300, city 60, hours / registration words / week label 100, sender 80, phone 30, email 254. The database has its own, a little higher (Session 33, next line)
  - Logging out empties the owner login box
- Database limits (Session 33, run by P's reviewer after P's yes on Dec 13, 2026, ~22:20 PT; `~/Documents/popcamps-backups/2026-12-13/sql/session33-2-limits-2026-12-13.sql`, undo: `session33-3-limits-2026-12-13.UNDO.sql`, not run). 13 rules are live; a save that breaks one is refused:
  - `user_children`: name 60, age 10, emoji 20 characters; (id, user_id) unique
  - `user_profiles`: full_name 120, zip 20
  - `user_schedules`: notes 1,200, custom_dates 30; the child must belong to the same parent (`user_schedules_child_same_parent_fkey`: child_id + user_id → `user_children`, deleted with the child)
  - `camp_edit_requests`: edits 60,000 bytes, status 20 characters, photos_to_add and photos_to_remove 2,000 bytes each
  - Raising a page limit above these needs a database change first
- Calendar and family honesty (Session 34, Dec 15, 2026; branch `build1-session34-family`, merged into main in ce8a1c6 and pushed):
  - Only the dates of a calendar entry are stored, not the session. When several sessions of the camp have those dates with different names, the card shows no session name (never a wrong one). Since Session 35 only for entries without a stored session
  - `familyStatus()`: 'ready', 'loading' or 'error'. Until the children and calendar are read (with the camps), My calendar, Saved camps and My family say "Loading your …" or "Could not load your …" with "Try again", never "empty", and "+ Add child" is hidden; adding a child or a camp says "Your calendar is still loading" (`familyReady`). Logging in from "+ Add a child" or "Add to my calendar" goes on once the family is here (`whenFamilyReady`)
  - A camp removed from PopCamps stays on the calendar as "This camp isn’t listed anymore" with its dates and note (`goneCamp`, `campOf(item)`); since Session 35 with its stored name. Saved camps: "1 saved camp isn’t listed anymore. Remove"
- Sessions and camp names stored (Session 35, Dec 15, 2026; database: `~/Documents/popcamps-backups/2026-12-15/sql/session35-2-sessions-names-2026-12-15.sql`, run by P's reviewer ~16:25 PT, undo `session35-3-…UNDO.sql` not run; page: branch `build1-session35-sessions`, merged into main in 071743a and pushed):
  - A calendar entry stores the session picked (`session_id`) and the camp's name (`camp_name`); saved camps store `camp_name`. The page must never go live on a database without these columns (adding camps would fail)
  - The card names the stored session (`entrySession`: only while the camp still has it on the entry's dates), with that session's hours
  - One rule for "Already on …", the "Overlap" flags and the entry window's overlap note: `datesClash` (hours from `entryHours`: 2027 data only). No clash: no shared day; daily hours known for both and apart (a morning and an afternoon session, also of two different camps); one ending on the day the other starts, both longer than a day, unless both have known daytime hours that meet. Anything else, or hours unknown: a clash
  - A removed camp: "Camp Firwood — isn’t listed anymore" (card and window), "Camp Firwood (not listed anymore)" in overlaps; saved: "A and B aren’t listed anymore. Remove" (the count when a name wasn't stored)
- Calendar fixes (Session 36, Dec 16, 2026; branch `build1-session36-calendar`, merged into main in 84814e7 and pushed):
  - A card flags a camp that changed: "Not running in 2027" / "Not on the camp’s 2027 dates" (`entryChange`)
  - The entry window asks "Discard your changes?" before unsaved changes are lost (`openSheet`'s `canClose`, `askDiscard`)
  - Remove shows "Removed · Undo" for 8 seconds (`showToast`'s action, `undoRemove`). The bottom message has the light edge `1.5px solid var(--line)` so it shows over the footer
  - After a log-out in another tab, My calendar, Saved camps and My family say "You’ve been logged out" (`_loggedOutElsewhere`, `loggedOutHtml`)
  - A save refused with 23503 (something it points to is gone) says "Please reload the page"
- Camp-owner fixes (Session 37, Dec 17, 2026; branch `build1-session37-owners`, merged into main in 3f23666 and pushed):
  - Approving a request when a newer one for the same camp is waiting or approved asks "Approve the older request?" (`askApproveOlder`)
  - The dashboard's website is checked with `siteUrl` / `SITE_BAD`, as in the change form (an empty one is refused); the registration link must be a real https address (`seasonProblems`); Approve checks both
  - The same changes as the request still waiting are not sent again ("These changes are already waiting for review.", `_ownerWaiting`, `sameEdits`)
  - Enter in the owner login box clicks the button. Every answer is "If this email has a camp owner login, a link is on its way. Nothing arrived? Email hello@popcamps.one." (`OWNER_LINK_SENT`); only an unreachable service says "Check your connection". The box's line: "Already manage a camp on PopCamps? Log in to update your listing." (P avoids "claim")
  - D-5 (owner requests only as 'pending'): `~/Documents/popcamps-backups/2026-12-17/sql/session37-2-…sql`, undo `session37-3-…UNDO.sql` (not run)
  - New owner requests must be 'pending' (database rule; INSERT rule "Owners can submit requests" ends with AND (status = 'pending'); run by P's reviewer on Dec 17, 2026, ~12:37 PT)
- Directory and 2026 vs 2027 (Session 38, Dec 17, 2026; branch `build1-session38-directory`, merged into main in 3dfa1be and pushed):
  - A provider matches an age, name or type search when it or one of its programs does (`orItsPrograms`); for age the provider's own ages (`getCampSeason().own`), so a gap between programs never matches. Its card and page show the whole range of its own and its programs' ages; the owner's change form still shows its own
  - A provider's card is left out when one of its programs is in the results (`withoutListedProviders`), in both date groups
  - The city box drops a trailing "WA" / "Washington" (`typedCity`); one letter is no city (no tag, "All of Washington"). Analytics counts "Seattle WA" as "Seattle, WA"
  - Nearby keeps every typed-city match and adds its cities; `NEARBY_MORE` (47 cities, each pair both ways, `nearbyOf`) adds to `NEARBY_CITIES` (unchanged); "and nearby" and the "Nearby cities" tag only when Nearby adds a city with camps
  - "Multiple locations" in any form is never offered as a city (`isOneCity`)
  - A date search counts only 2027 sessions (`has2027SessionInRange`); `campHasSessionInRange` and `parseSessionDate` were removed. The search date fields start at Jan 1, 2027 (`SEARCH_FIRST_DAY`, `dateField`'s `min`); an address's dates before that are dropped
  - Hours known only from the 2026 listing (`hoursLastSummer`), before & after care and meals (2026 listing only) say "Last summer (2026)" (`LAST_SUMMER`) on cards, the camp page and My calendar; ages are never labelled. The Overlap check (`entryHours`) never uses 2026-only hours
  - "2027 dates not yet on PopCamps" on cards and pages, as the heading in a date search, and in the empty 2027 search. "More 2027 dates not yet posted", "No camps with posted 2027 dates…" and the "2027 dates posted" switch keep "posted"
- Accessibility (Session 39, Dec 17, 2026; branch `build1-session39-a11y`, merged into main in 1fbe25f and pushed; Session 39a, Dec 18, merged in 93c1166):
  - A screen change puts the keyboard on the new screen's heading, without a ring (`focusScreen`, from `showPage`); not when the page first opens, nor under a window. Back to results or to a provider page returns it to the card opened (`focusCardOf`, the step's `card`)
  - A window whose code doesn't focus a field starts on its title (`openSheet`); the phone menu keeps Tab inside it and its button
  - The tab title follows the screen (`screenTitle`, e.g. "Camp Sealth · PopCamps"); home keeps the page's title. Never a child's or person's name
  - Results have a hidden heading "Camp results"; "Skip to content" is the first Tab stop (`skip-link`)
  - The results summary and date fields wrap instead of "…"; "Any age" uses a no-break space. Below 360 px the top bar is tighter (side padding 10 px; below 330 px 8 px, Session 39a, branch `build1-session39a-font`, merged into main in 93c1166 and pushed) so "Sign up / Log in" is whole from 320 px with the site's font
- Speed and sharing (Session 40, Dec 18, 2026; branch `build1-session40-sharing`, merged into main in c29f1d0 and pushed): the Supabase `<script>` (unchanged, with its fingerprint) sits just before the main script, not in the `<head>`, so the page draws while it downloads; camp rows 1–1,000 and 1,001–2,000 are asked for together; the page area is at least one screen tall (`#pages` `min-height:100vh`), so the footer never starts in the first screen; the results summary's name starts with its words (hidden ", change search" after them); the Privacy opt-out link reads "Google's opt-out browser add-on"; `PopCamps.mp4` and the old `og-image.png` removed (copies in `~/Documents/popcamps-backups/2026-12-18/session40-removed/`; in git history at 9025cbb and 549a0af); new tab and iPhone icons (Day camp); `404.html` for wrong addresses
- Last summer's dates wrap (Session 41-fix, Dec 21, 2026; branch `build1-session41fix-last-summer`, merged into main in 483a633 and pushed): a long row in "Last summer's dates (2026)" wraps onto the next line instead of being cut off at the list's edge (only that row's inline style: `flex:1;min-width:0;…;overflow-wrap:break-word`)
- Pages for search engines and AI tools (Session 41b, Dec 21, 2026; branch `build1-session41a-pages`): Kirkland pilot live: 89 camp pages at `/camps/<slug>/`, the city page `/summer-camps/kirkland/` and `/summer-camps/` (all cities), in `sitemap.xml` after the home page. Each page shows what the camp's screen in the app shows (a registration date always with its year), readable without JavaScript, with the site's Google Analytics tag; "Add to my calendar" opens `/#camp-<id>`. A link to a camp without a page yet opens the app. A city page needs at least 5 listings. Camps 1919 and 1920 (only a name and a place) get `noindex` and stay out of the sitemap. Generator: `node site-pages/generate.mjs` (`--check` writes nothing; `--cities`, `--all --new-cities`, `--gone <ids>`); it stops on an empty table, over 5% fewer listings, a missing function of `index.html`, "undefined" on a page or two spellings of a city, and it never deletes, commits or pushes. Tests: `tests-site/session41-pages.test.mjs`. More cities: Session 41c, next line
- More cities, step 1 of 3 (Session 41c, Dec 28, 2026; branch `build1-session41c-step1`, merged into main in 09c9af1 and pushed): 8 more city pages (Bellevue, Issaquah, Puyallup, Mill Creek, Bellingham, Tacoma, Auburn, Naches) and their 234 camp pages: 323 camp pages, 9 city pages, 334 sitemap addresses. The weekly refresh (`node site-pages/generate.mjs`, no city named) covers these 9 cities and gives a new camp there a page. The first 92 addresses are held in `tests-site/published-addresses.json`: only add to it. Steps 2 and 3 (the other cities, then every camp and the footer link "Camps by city") each need P's look at Search Console and P's yes; plan: `~/Documents/popcamps-backups/2026-12-28/session41c-plan/PLAN.md`. Tests: `tests-site/session41c-cities.test.mjs`
- Own plans in My calendar (Session 42, Dec 23, 2026; branch `build1-session42-own-plans`, merged into main in 0a1c619 and pushed): "+ Add my own plan" under the summary card (signed in, with a child): title (120), children, dates, optional note (1,000)
  - Kept in their own list (`ownPlans`, table `user_own_plans`; block "MY OWN PLANS" in the script), never in `scheduleItems`: "camps registered", "camps planned", "Already on …" and the camp page's button are about camps only. The page must never go live on a database without the table (the calendar would say "Could not load")
  - The block is the camp block in its neutral gray with "My own plan"; its window has title, dates, note, Save, Remove (with Undo) and the calendar file. All kids: same title and dates share one block ("Whose plan?"); a change is for one child
  - Overlap: a camp during an own plan (hours unknown; the changeover-day rule applies); two own plans never (P's decision)
  - A plan on a Saturday and/or Sunday only (`weekendOnly`) shows in its week, but the week stays open and isn't counted as planned
  - Nothing about own plans goes to analytics. No change to the `<style>` block (the generated pages copy it). The Privacy page names own plans; its date is now December 23, 2026, the Terms' stays December 13
- Back arrows (Session 43, Dec 29, 2026; branch `build1-session43-back-arrows`): on results, the camp page and the provider page the arrow is the browser's Back (`screenBefore`), so it returns to My calendar, Saved camps or wherever the parent came from; opened straight from a link, it goes where it always went. `labelBackArrows` names each arrow for where it leads. A camp reached from its own contact page's arrow counts as having no screen before (no loop). Tests: `tests-site/session43-back-arrows.test.mjs`
- City chips (Session 45, Dec 31, 2026; branch `build1-session45-city-chips`): `activeFilters.location` holds the highlighted Location chips and alone decides the cities of the results. The city box and "Include nearby cities" only fill it (`syncPlaces`, `setPlaces`, `addNearby`; state in `_places`); a chip tap changes one city (`tapCity`). Never filter by the box's text next to it, and never add a city anywhere else: one turned off must stay off. The address has `off=…` for those. "WA" is all of Washington. The city list also has cities where only programs are (Spokane Valley). Rules: `FLOW_CONTRACT.md`; tests: `tests-site/session45-city-chips.test.mjs`
- Known flaky test: the camp photo test in `tests-site/session4.test.mjs` ("photos were shown") fails now and then, also without any change to the site
- Listing accuracy disclaimer: on every camp detail page and footer
- Page load: shows loading spinner (not dummy data) while Supabase loads
- Date filter: camps with no dates (null/TBD) are excluded from date searches; umbrella camps check sub-programs
- Mobile camp cards: color banner height reduced to 80px (less wasted space, more camps visible)
- `subject_tag` column: repurposed as provider name tag (e.g. "Pedalheads", "Steamoji", "US Sports Camps"). All camps tagged as of Apr 19, 2026. Not used by frontend — for 2027 batch update efficiency only.

## Auth / login architecture (as of Apr 7, 2026)
- `onAuthStateChange` callback is **synchronous** — no awaits inside it (prevents Supabase auth lock deadlock)
- All async DB work runs in `_handleAuthSession(userId)` — called without await from inside the callback
- `_campsReady` flag: set true after `loadCampsFromSupabase` finishes
- `_userDataLoaded` flag: set true when `loadUserData` runs — prevents double-load
- `loadUserData` only runs after BOTH auth session AND real Supabase camps are ready
- `logOut()` resets `_userDataLoaded = false` so next login works correctly
- Login timeout: 30 seconds
- logOut() clears the UI and shows home at once; signOut (`scope: 'local'`, this device only) finishes in the background. `_signingOut` is set meanwhile (5s cap): a new login or sign-up waits for it, and repeated sign-in events are ignored

## 2027 dates (as of Dec 1, 2026)
- The date search uses only the 2027 sessions in `camp_sessions` (`has2027SessionInRange()` via `getCampSeason()`, since Session 38). Camps without 2027 dates are listed below the matches under "2027 dates not yet on PopCamps". The old `session_dates` text (2026, no year) is shown only under "Last summer's dates (2026)" and never matches a date search. The summer bar and My Calendar use summer 2027 (`SUMMER_FIRST` = Jun 7 / `SUMMER_LAST` = Aug 30: 13 weeks, since Session 20).
- The site reads the 2027 tables (`camp_seasons`, `camp_sessions`) for dates, hours, ages and registration.

## Scheduled work
- **Supabase keep-alive**: GitHub Actions workflow `.github/workflows/keep-alive.yml`. Reads one camp every 3 days so Supabase doesn't pause. If Supabase doesn't answer, the run fails and GitHub emails P (commit 7effc7d). GitHub turns scheduled workflows off after 60 days with no commits.
- **Claude cloud scheduled tasks can't reach Supabase or GitHub.** They report success but change nothing. Don't rely on them for data work. Existing PopCamps tasks:
  - PopCamps — Monthly New Camp Discovery: on (does nothing; to be switched off or rebuilt in Phase 2)
  - PopCamps — Add 2027 Banner (Nov 1): off
  - PopCamps — Clear 2026 Dates + Add 2027 Banner (Sep 15): off
  - PopCamps Weekly Date Research: off
  - PopCamps Weekly Date Checker: off

## Camp type colors (imgClass)
| Type | Class | Color |
|---|---|---|
| Sports | img-sports | Green |
| Arts & Crafts | img-arts | Purple |
| STEM | img-stem | Blue |
| Outdoor | img-outdoor | Earth green |
| Academic | img-academic | Navy |
| Music | img-music | Pink |
| Dance | img-dance | Coral |
| Cooking | img-cooking | Orange |
| Variety | img-variety | Teal |

## 2027 plan
0. Stabilize — done (Nov 24, 2026)
1. Measure and decide
2. Data foundation — `camp_seasons` + `camp_sessions` created and 2027 rows added (Nov 24, 2026); duplicates removed; the site reads them (Dec 1, 2026)
3. Quick 2027 fixes — by Jan 4, 2027
4. Weekly 2027 date checks — from Jan 4, 2027
5. Mobile-first redesign
6. Launch, then marketing
7. Registration alerts

## Work log
Full history of all changes: `~/Documents/campquest/CAMPQUEST_WORK_LOG.md`
