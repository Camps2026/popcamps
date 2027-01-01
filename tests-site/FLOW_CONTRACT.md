# Flow contract: what the site tests guarantee

Plain-language checklist for the redesign. Every line is checked by a test in this folder (file in brackets).
Build 1 is done only when every test passes on the redesigned site.

**Rules for the redesign**
- Only `page.mjs` may change: it is the one file that knows which element is which. The tests (`*.test.mjs`) stay as they are.
  A test may change only when P decides that a *behavior* changes; then the line below changes too.
- Keep the `data-test="…"` names (and `data-test-id` on camp cards, programs, calendar and list entries) on the new elements. They show nothing.
- Run: `tests-site/run.sh` and `SCHEDULES_UNIQUE=old tests-site/run.sh` (the old database rule). Another copy of the site: `SITE_INDEX=<file>`.

## Account [flow]
- Signing up with email and password signs the parent in at once and asks for a first child.
- The top bar, the Profile page and the account window show the email (or the stored first name), never a blank, "null" or "undefined".
- The top bar fits a phone (390 wide), also with a very long email.
- Sign-up says "By creating an account you agree to the Terms and Privacy Policy", with links that open those pages in a new tab; `#terms` and `#privacy` open the pages directly; any other address opens the search page.
- If setting up the account half fails, the parent is told; "Try again" finishes it without a second account, and no welcome is shown too early.
- A wrong password shows a message; the right one then works.
- Logging in says "Welcome back", closes the window and opens nothing else.
- Logging out empties the screen.
- "Clear My Data" asks first, saying it deletes the children's profiles, the calendar and the saved camps and that closing the login is done by email; if it fails the parent is told, stays signed in and keeps the data; when it works the children, calendar, saved camps and profile are gone, the login stays, and the parent is signed out.

## Returning parents [flow, journey]
- After a reload the child, the camps, the dates, the notes and the registered marks are there: whichever of camps and account check comes first, and when only the fallback check finds the session.
- After log out and log in everything is there, each child once.
- Logging in before the camps have loaded: the calendar fills when they arrive.
- A problem drawing the account box never stops the calendar from loading.
- If the calendar can't be read at login, the parent is told, and is not asked to add a first child.

## Nothing is lost on the way [flow]
- The camp a parent tapped before signing up or logging in is still offered afterwards, also after a wrong password, or when going from log-in to sign-up and back.
- "+ Add Child" while signed out (calendar or Profile) leads to one child form, never two.
- Cancel (or a tap outside) on the first-child form: a message says the account is ready but the camp is not on the calendar, and how to add it; adding it then works. With no camp in mind, the message does not mention one.

## Children [flow, journey]
- A child can be added (first or later), renamed and given another age; tabs, Profile and database agree.
- Adding or editing that fails shows the retry message and keeps the old state; trying again works.
- Removing a child removes that child's camps too, and nothing of the other children.
- Removing that fails at any step: the retry message, nothing is lost on screen, and stored rows are put back where possible; what is on screen can really be changed; trying again finishes.

## Adding a camp [flow, journey, constraint]
- With one child the site asks for dates; with several it first asks which child, and shows what each already has.
- After adding: the calendar opens and says "Added to <child>'s calendar".
- The same camp, child and overlapping dates (same, sharing one day, inside, around) is refused, naming the dates already there; the window stays so other dates can be chosen.
- Different weeks of the same camp, for the same child, are allowed (new database rule).
- The same dates of another camp, and the same week for another child, are allowed.
- An old entry without dates does not stop a week from being added.
- Dates confirmed for one child are never used for another.
- Two quick taps add the camp once.
- "Already registered" is stored and shown as registered.
- A program inside an umbrella camp is saved, shown after a reload, opens from the calendar, and "back" leads to its umbrella camp.
- The button on the camp page names every child with the dates ("Added for Maya (Jul 5–9)"), whichever child's tab is open; it returns to "Add to My Calendar" after removing the camp or logging out.
- If saving fails (refused, or no connection): the retry message, nothing added, the window stays; trying again works.

## Calendar [flow, journey]
- Each child's calendar shows that child's camps with the right dates; there is no second list repeating them (removed Dec 1, 2026).
- Everything is in summer 2027: full summer = the 13 Mondays Jun 7 to Aug 30 (Session 20; was 14, Jun 7 to Sep 6); no 2025 or 2026 in the calendar or the add-camp window, also for a camp without dates; a camp without chosen dates is placed in 2027.
- "Find a camp" in an open week searches that week (Monday to Friday).
- Overlaps are marked for the same child only, and only on the entries that overlap, not on another week of the same camp.
- Dates can be changed: really saved; a change that would overlap the same camp is refused; moving to a free week, or keeping part of its own, works.
- A note is really saved, survives a reload, and can be emptied; a failed save says so, keeps what was typed, and does not show it as saved.
- Marked registered / not registered is saved, from the entry.
- Removing one entry removes only that one, from the entry.
- Each of these that fails shows "That wasn't saved. Please check your connection and try again." and leaves the screen as it was.

## Saved camps (heart) [flow]
- Saving and un-saving a camp, on the camp page and on a search card, is stored and survives a reload; if it fails the heart goes back.

## Redesign (A3) [redesign]
- Buddies: 12 to choose from; the key is stored in `user_children.emoji` and shown on tabs, family page, summary, entry sheet, All kids cards and the which-child sheet, also after a reload; old emoji values show the default buddy.
- Which-child sheet: lists every child, marks one, the button names that child; "+ Add a child" comes back to the same camp; a tap on a 2027 session fills the dates.
- Date sheet: closes on a tap; a start sets an empty or earlier end; the end opens on the start month with earlier days greyed out; ✕ and a tap outside change nothing; never wider than the screen (320 to 1280).
- 2027 data: summer bar weeks match the sessions; "2027 dates not yet posted" for not posted, needs review and other years; 2027 ages and hours; hours left out when unknown; when the 2027 tables can't be read, everything works from the listing.
- Filters, date search, sorting, "New 2027 dates this week", providers, saved camps, All kids and one Save in the entry sheet.
- No emoji on any page; nothing wider than the screen; every control named and 44 px; text contrast 4.5.

## Session 1, Dec 1, 2026 [session1]
- Results: 30 at a time, "Show more camps" adds 30 without moving the page; the count is the total; any filter change starts at 30 again.
- Date search: the camps on those dates first; below "Camps that haven't posted 2027 dates yet (N)" the camps that match every other filter without 2027 dates; never "not running in 2027", never camps whose 2027 dates are other days; paging counts both; the 2027 message only when both are empty.
- A camp that asks families to contact it: "This camp asks families to contact them before registering.", its website (bold, underlined, new tab) and "Add to My Calendar"; no message form, no promise that PopCamps sends anything or that the camp replies.
- No emoji in the site; "Registration opens Feb 1, 2099" only in test fixtures; the footer says 2027 (its © year is today's, Session 25).

## Camp owners and the review [owner]
- Only the camp's approved owner sees the edit form; a signed-in user without a camp_owners row, or a parent, never does.
- The form has "Listing details" and "Summer 2027" (hours, price, registration opens, registration link, the weeks), filled in from the 2027 tables; a request stores only what changed: { listing, season, sessions: { add, update, remove } }.
- Before sending: end not before start, dates in 2027, ages 3–18 with min ≤ max, registration link starting with https://, each said next to its field.
- The camp picker (Session 8: "Change my camp's info"; before: the claim picker) picks the camp by its id, also when its place in the list is another number.
- Since Session 8 the owner login box opens only at the private address `#admin-login` (P's admin sign-in); it is not linked anywhere.
- The admin sees, per request, the camp and each change before → after, weeks added / changed / removed.
- Approve applies only the allowed fields, creates the 2027 season when there is none, adds and changes weeks, removes weeks only after a confirm that lists them, sets confirmed / last changed / "camp owner", and marks the request approved only when every step worked; otherwise it names the step and the request stays pending. Reject is checked too.
- After approval the camp's card shows the new 2027 dates and hours and "Updated by the camp".

## Database rules the site must live with [harness, constraint]
- OLD rule (one row per child and camp): a second week shows the retry message; nothing is added, nothing is lost.
- NEW rule (child, camp and dates): a second week is stored; an exact repeat is still refused, also when it was added in another tab.
- The fake database has the real keys, required columns, unique rules, links (deleting a child deletes its rows; deleting a login deletes everything of that person) and "own rows" security, from the schema snapshot of 2026-11-30.
- It also has the listing, the 2027 tables and the camp-owner tables with the live rules: everyone reads camps, seasons and sessions; only admins change camps and add or change seasons and sessions; nobody deletes sessions (until owner-rules-2026-12-01.sql: admins); a signed-in user sends requests only as themself; only admins review them. As in Postgres, a change a rule doesn't allow changes 0 rows without an error.
- No test reaches the network or Supabase.

## The whole journey [journey], one child and two, both rules
- Sign up → add child(ren) → week 1 → week 2 of the same camp → an overlapping week is refused → change a week's dates → note → registered → reload → log out → log in → everything is still there → remove one week → rename the child → remove the child and its entries → reload → still so.

## What a redesign may have to touch besides `page.mjs`
- Failure tests name the stored step that fails (e.g. `user_schedules.delete`). If the redesign stores things in another order, P decides whether that test's step changes; the guarantee does not.
- One test breaks the account box through the site's function `renderProfileAccount` (in `page.mjs`); it stops with a clear message if that function is gone.
- Words the tests check on purpose (messages, "Added for Maya (Jul 5–9)", "Add to My Calendar") are behavior. A new wording is P's decision.

## Session 2, Dec 1, 2026 [session2]
- The fake database follows the live rules since owner-rules-2026-12-01.sql ran (Dec 1, 2026) by default; setting `rules: 'before'` gives the earlier ones.
- An owner's request carries `owner_email`; the review page shows it (older requests: the account number). It is never applied.
- Review page on a phone: each change is a block (What / Now / After); no word or date range is split.
- Owner form: "Use .5 for half years (3.5 = 3½)" under each week's ages.

## Camp photos (display only) [photos]
- Photos come from the planned table `camp_photos`, approved rows only; no table or not readable = no photos, no error, nothing asked for.
- Card (since session 4; sizes from session 6): at most one photo, the cover (one approved photo = that one; else the lowest sort_order),
  a 68 px square 16 px from the card's top and right edges, `-thumb.webp` (160 px square), lazy, part of the card's link; the heart stays
  put over its top-right corner. Only the name keeps 80 px free on the right, on every card; the "City · Ages · hours" line is full width
  and starts at least 4 px below the photo. A card is the same size, every part in the same place, with or without its photo
  (session4.test.mjs; the fake's photos: 'all' gives every camp without a usable photo one). No photo: nothing in the corner.
- The site asks for photos only when `PHOTOS_ENABLED` is true; the tests turn it on with any photos setting ('on', 'all', 'denied', 'missing').
- Camp page: a row of the photos (cover first), "1 / N" when more than one; a tap opens the full-screen viewer (`-full.webp`, whole photo on dark),
  ← → / swipe / arrows move, Escape or close shuts it and the focus returns to the photo tapped; the keyboard stays inside while open.
- Addresses are only the bucket + a plain storage_path; a path with "..", "://" or other characters is ignored. Lists ask only for `-thumb` (never `-card` or `-full`).
- In the tests: setting `photos: 'on'` (photos.sample.json) or `'denied'`; the photo files are tests-site/photos/ (made by make-photos.mjs).

## Session 8, Dec 4, 2026: for camp owners [session8]
- The menu says "For camp owners". The page: kicker "Washington summer camps", heading "For camp owners" (the largest text: 34 px phone, 44 px computer), "What would you like to do?" (17 / 19 px), a drawing that never touches the words, and exactly three choices: "Add my camp", "Change my camp's info", "Email us" (mailto:hello@popcamps.one, subject "Something else", the address shown with "Copy email address" → "Copied"). No login, claim, account or timeline words.
- Both forms only send a request to Formspree (Add: the List Your Camp form; Change: the Claim Your Camp form), with the empty spam trap `_gotcha`; nothing is written to the database. "Thanks. We received your request." only after it was sent; a failure says "Your request wasn't sent. Please check your connection and try again." and keeps everything typed.
- Add: camp name, website (https://), your name, your email, each said under its field when missing or wrong. Under the name, "Already listed? Tap your camp." with at most 3 camps; a tap opens the Change form for that camp; no box when none match.
- One camp-name matcher (Add box and Change search): any word order, filler words ("camp", "the", "and" …) left out, "&" = "and", no apostrophes or punctuation, one-letter typos in words of 5+ letters, the city counts; at least 2 letters; at most 8 in the search; "No match. Try fewer words, or add your camp." leads to the Add form.
- Change: pre-filled from the data already loaded (2027 sessions, ages and hours; last summer's dates never). It sends every field as `original_<column>` and `new_<column>` in the stored format (ages as numbers, hours "8:30am–3:30pm", sessions as ISO dates with ids plus the site's own date text), `changed_fields`, `closed_or_not_running`, the sender, `email_check` ("Email matches camp website" for the website's domain or a subdomain; free email services "Needs checking") and `summary` (one "Field: old -> new" line per change, then the email check). Nothing changed and not closed: "Change at least one thing before sending."
- An umbrella with programs: only the camp-wide fields, plus its programs to choose; a program's form is its own (its `parent_camp_id` sent).
- Every camp page: "Is this your camp? Change this camp's info" under the note (source `camp_page`); no "Claim listing", no "Report wrong info".
- No response times promised anywhere on the site.


## Session 9, Dec 4, 2026: owner form tweaks [session9]
- Change form City box: suggestions while typing, from the same city list and dropdown as the parent search, Washington names only ("… , WA"; "Statewide, WA" included, as in the parent search), at most 8, never an invented city ("Cann" offers nothing). A tap fills "City, WA". A town not in the list can still be typed (sent as "Town, WA"). Each suggestion 44 px; the list never wider than the screen (320 and 390 px).
- Both forms (Add and Change): a checkbox "I confirm I work at this camp." (no "By sending…" sentence). Not ticked: Send is refused, "Please tick the box to confirm you work at this camp." in red under it, listed last among the problems; nothing sent. Ticked: the request carries `work_confirmed: "yes"`.
- Change form order: Camp name, Camp type (and second type), Website, City, Description, Youngest/Oldest age, Daily times, Session dates, "closed or not running". An umbrella: Description under City, above its programs. The request's keys are unchanged (plus `work_confirmed`); `changed_fields` and the summary follow the form's order.

## Session 10, Dec 4, 2026: the Filters button [session10]
- The Filters button (phones) shows the usual filter drawing (three lines with slider knobs, about 18 px, in the button's own colour, hidden from screen readers) before "Filters"; its name stays "Filters", or "Filters 2" with two filters on. The count is hidden with no filters.
- The "Filters" heading (computer panel and phone sheet) has the same drawing.
- At 320 and 390 px the button is at least 44 px tall, inside the screen, contrast 4.5, with or without the count. How filters work is unchanged.

## Session 11, Dec 4, 2026: a gently alive hero and small touches [session11]
- Motion is CSS only and changes only transform and opacity; no new files or requests. With "reduce motion" nothing moves (hero still, sheets open at once).
- Home hero: rays turn once in 60 s; the sun glows (1 → 1.06, 4 s); the flag rests, then flutters briefly about every 3.6 s; the two water lines sway 3 px, out of step; the bird (the small mark top left) bobs 3 px over 4 s; the two dots stay still. The owner hero (same drawing, fewer parts): rays, sun, flag. The hero pauses off screen or in a hidden tab (one IntersectionObserver).
- Buttons press to 0.97; the heart pops (1.2) only when saving. Sheets animate opening only (phone: slide up, the Filters sheet too; computer: fade and rise 16 px); closing stays instant. Results cards that weren't on screen fade in and rise 8 px (first load, "Show more camps", new matches); cards already shown stay still. The toast slides in a little softer (0.28 s).
- The test harness keeps all motion off except where a test sets `motion: 'on'` or `'reduce'` (Session 11 tests only).

## Session 12, Dec 5, 2026: sign-in windows, the session count, the Privacy Policy [session12]
- Reset your password: the button says "Send reset link". Sent: the form makes way for "Check your email" and "We sent a reset link to <address>. It can take a few minutes; check your junk folder too." with one "Close" (Session 25) that closes the window. A refusal: "That didn't work. Check the address and try again." (the form stays). A wrong address: "Enter a valid email address."
- Set a new password (opened from the reset link): "Save new password". Saved: the window closes, "Password changed. You're logged in." and the parent is logged in on the site with the link's own session (name in the menu, family, calendar and saved camps), with no second sign-in. A refusal: "That didn't work. Try again."
- Plain messages only: the sign-in service's own words never reach the page (only the console). Log in: wrong email or password → "That email and password don't match. Try again or reset your password."; anything else → "That didn't work. Try again." Sign up: an address that already has an account → "That email already has an account. Log in instead."; anything else → "That didn't work. Try again."
- Every sign-in window (sign up, log in, reset, new password) closes with its ✕. Log in has no "Cancel"; only sign up keeps "Maybe later".
- The camp page's count is the number of sessions its list shows (changed in Session 27, before: date ranges): "N sessions"; by week from 20 sessions on; a single session: just the dates. Cards and the umbrella page show no count.
- Privacy Policy (words changed again in Session 29, see there): Formspree delivers the camp owners' forms; Resend sends account emails such as password reset links; "Camp owners who contact us: their name, work email, an optional phone number, and the camp details they send". "Send administrative information — such as password reset emails" (no email login links).

## Session 13, Dec 5, 2026: more room in the home hero drawing [session13]
- Home drawing (viewBox 0 -14 142 126): the sun at (122, 6), radius 9, its rays end at y 23, 21 units above the tree top (y 44); the tree at x 114; the ground line to x 134; the right water line from x 88; the roof dot at (88, 46). Tent, flag, door, bird, left water line and left dot unchanged.
- Size: phones 128 × 114 px (today's width, so the headline wraps as before: 5 lines at 320 px, 2 at 390); computer 250 × 222 px. The headline and the drawing never touch; nothing wider than the screen.
- The home sun glows and its rays turn around the sun's own centre (122px 6px, its own rule); the owner page drawing is unchanged (100px 22px).

## Session 14, Dec 6, 2026: owner flow fixes [session14] (replaces the older wording above where they differ)
- "I confirm I work at this camp." looks exactly like "This camp is closed or not running" (box and words on one line, 15 px, 12 px apart); the red outline never covers a letter (both forms, 320/390/1280 px).
- Thank-you: "Thanks, <first name>." Change: "We'll check your changes against your camp's website before they appear on PopCamps. If we need anything, we'll email you at <email>." Add: "We'll review your camp and its website before it appears on PopCamps. If we need anything, we'll email you at <email>." "Back to <camp>" (opens it) only when the Change form was opened from that camp's page; always "Back to the owner page". Name and email shown as typed (never as page code). No timeline, "approved" or "live".
- Websites (both forms): "mycamp.org", "www.mycamp.org", "http://…" are sent as "https://…". Spaces, no dot or another scheme: "Enter your camp's website, for example mycamp.org". A Change-form website left as it was is never checked. Placeholders "mycamp.org".
- Add form: "Your work email", placeholder "you@yourcamp.org" (you@<domain> once a website is typed), hint "An email at your camp's website helps us confirm it's you."; empty: "Please enter your work email."
- More matches than shown: "Showing 8 of N. Add a city to narrow it down." under the Change search; "Showing 3 of N. …" in the Add box. Nothing when all are shown.
- Owner page: "You don't need an account. Just send us a form." above the three choices; on "My camp is on PopCamps": "Same change for several locations? Email us at hello@popcamps.one and list them." (mailto, subject "Several locations").
- "PopCamps" everywhere people read it, the tab title too ("PopCamps | Washington Summer Camp Directory"); the domain and code names stay lower case.
- The owner hero question never leaves one word alone on a line ("to do?" kept together).

## Session 15, Dec 6, 2026: the home hero scene and the filled buddies [session15] (replaces the Session 11 and 13 home drawing notes above)
- Home hero: "Find your kid's" / "summer camp" (two lines, a real h1) and "Across Washington State"; no label above, no camp count. Phone 326 px tall, 28 px headline, 15 px subtitle; computer (900 px+) 505 px, 52 px, 19 px. The search card overlaps as before.
- Behind the words, one inline SVG from the approved design (HERO_APPROVED_DESIGN_V2), the same shapes every time (hero-design-paths.json holds the design's own paths); phone layout below 900 px, wide layout from 900 px, rebuilt only when the screen crosses 900 px. It reaches every edge of the hero; hidden from screen readers.
- Plain sky: the words never touch a tree, mountain, cloud or bird at 320/390/430/900/1280/1920 px, through the clouds' drift, the trees' sway and the birds' whole flight (birds at least 19.9 px away at 320 px; their path is the design's).
- Time of day on the visitor's clock: day 7:00–16:59, evening 17:00–19:59, night 20:00–6:59 (stars, no birds, white headline, bigger fire glow, fireflies); re-checked each minute and when the tab is shown again; the colours fade for 1.2 s only while the time of day changes (.pc-fading, the one exception to transform/opacity). ?scene=day|evening|night forces one, for testing; nothing on the page switches it.
- Motion: the layers rise in once per visit (returning to the home view shows the scene settled); every loop pauses off screen or in a hidden tab, the stars and sparks too; "reduce motion": completely still. Scroll depth once per frame, passive listener. No images, no new requests; the owner page keeps its own drawing.
- Buddies: the 12 filled animals on their own coloured circles (BUDDIES_APPROVED), class buddy-icon; picker order Cat, Frog, Giraffe, Bear, Bunny, Fish, Bird, Owl, Turtle, Pony, Penguin, Dog. A child stored as "mouse" shows the pony everywhere and is saved as "pony"; new children store "pony". The chosen tile keeps its outline.

## Session 16, Dec 7, 2026: scenery on every page, one way to do each thing, signed-in fixes [session16] (replaces the older wording above where they differ)
- Camp and provider page headers: the approved drawing for the camp's first type (Sports, STEM, Arts, Music, Academic, Dance, Cooking, Outdoor, Variety; Chess, Language, Leadership and Writing use Academic, Science STEM, Arts & Crafts and Media Arts, Swimming and Health Sports, anything else Variety), path for path as in the design files (scenery-design-paths.json). It keeps its 4:1 shape (at least 100 px tall, never cropped); title, place line and type chip never touch a drawn shape at 320/390/1280 px, with the longest camp name.
- Owner page: a sky header with the mini camp scene (150 px) at its foot, its sun moved to x 300 like the sign-up banner (P, Dec 7); no small label above "For camp owners", no outline drawing. Sign-up, log-in and reset sheets: a 104 px banner of the mini scene at the top (sun moved to x 300), the handle on it. Owner thank-you: a 120 px banner on the card.
- Empty screens (no results, empty calendar, no saved camps): their approved picture above the same words. Footer: deep green (#143430), full width, the treeline above the words; words in the page column, still readable. The treeline is the phone-size tile (400 × 76) repeated side by side, an odd number centred on the screen (one on a phone, 5 at 1280 px), edge to edge, never wider than the screen (P, Dec 7).
- The camp page's 2027 sessions box: dates in one fixed column on one line, every description starting at the same place.
- Motion: each drawing rises in once per visit; afterwards only the sun glow, mist, lamp and flame loop; off screen or in a hidden tab they pause; "reduce motion": still.
- Every back button is the same 44 px round arrow, named for where it goes (the thank-you one "Back to <camp>"). One backdrop (rgba(20, 52, 48, .42)) behind every pop-up, the Filters sheet and the menu. The menu marks the page you're on (aria-current, bold, a deep-teal dot).
- "Clear My Data" asks in our own pop-up ("Clear my data" / "Cancel"), never the browser's. A field to fix has a 2 px red outline, gone as soon as you type. "Copy email address" says "Email address copied" in the message bubble. A saved heart is filled deep teal. "Registered" has a tick and a green tint, in the same place for one child and All kids.
- Change form: sessions are soft cards with their title inside; hours are picked in our own pop-up (every 15 minutes from 6:00 am to 9:00 pm, Morning / Afternoon / Evening, "No time" to clear; a stored time off that grid is kept). Privacy and Terms headings in sentence case (names kept).
- Signed in, the header shows a round badge with the email's first letter, named "Account". The account window's email breaks only after the "@" (smaller, down to 13 px, if needed; an address too long even then may break anywhere so it never runs off the window). My Family's Account box: Email (its own full-width line, breaking only after the "@"; a half too long even alone may break so it stays in the box) and Member since (P, Dec 7).
- Add to calendar: sessions are told apart by their own id (two themes in one week are two choices); long names wrap; the list never scrolls inside. "Find camps" from a child's calendar searches that child's age; from All kids, any age. Child buttons wrap; "+ Add child" always shows. Sign-up: "Welcome to PopCamps".

## Session 19, Dec 9, 2026: the "2027 dates posted" filter [session19-dates-filter]
- The Filters panel has a "2027 dates posted" switch right after Dates, with the line "Only show camps that have announced 2027 dates". It is a real switch for screen readers, off by default, at least 44 px tall, inside the panel at 390 and 1280 px, with a bold label like the other filter headings.
- Off: every search shows the same camps and groups as before.
- On: only camps whose 2027 season has dates (partial or confirmed, with sessions; an umbrella through its programs). With dates: only camps with a 2027 session on those days; the "haven't posted 2027 dates yet" section and its heading never show. City, age and the other filters keep their usual rules (age: the camp's overall 2027 range; an umbrella keeps its listing ages until every program has 2027 ages).
- On: the count reads "N camps · with 2027 dates posted" (N = the cards), the phone's button "Show N camps", and a "2027 dates posted" chip shows (counted in the Filters badge). The chip, "Clear all" and, on an empty list, "Show all camps" turn it off.

## Session 20, Dec 9, 2026: calendar and "add a camp" clean-up [session20-calendar] (replaces the older wording above where they differ)
- The summer is the 13 weeks from Jun 7 to Aug 30 – Sep 3, 2027 everywhere: the calendar's week rows, the summary's "x of 13 weeks planned" and its bar, and the summer bar on camp cards and pages. A bar still grows for a camp that runs earlier (from May 31) or into September.
- My calendar: every summer week is its own row; another week shows only when a camp runs then. An empty week is its own dotted box, "Open week" ("Open for everyone" in All kids), whose "Find camps" searches that week (Monday to Friday). A week where only some children have a camp says "Nothing yet for" the others. Nothing collapses (no "N open weeks" box).
- Add-camp sheet: "Have you already registered on the camp's website?" reads like a heading (17 px, bold, dark ink) and labels its buttons "Not yet, I'll register later" and "Yes, I'm registered"; both save. Both buttons look the same (white, outlined, neither filled), so neither seems already chosen, and the line under the question says "Tap one to finish adding it to your calendar." (Session 44).
- Calendar entry sheet: Save first, the only filled button; under it "View camp page" and "Remove from calendar" (red words) as white outlined buttons, then a small quiet "Add to Google / Apple Calendar" button; none underlined, all at least 44 px tall, inside the sheet at 390 and 1280 px.

## Session 21, Dec 9, 2026: the Overlap label on calendar cards [session21-overlap]
- One child's view: a camp that shares a week with another of that child's camps shows the overlap picture and "Overlap" at the card's top left, in the badge's row and clear of it. The "Registered" / "Not registered yet" badge stays at the top right, exactly where it is on a card without an overlap (390 and 1280 px).
- All kids: unchanged. The children are at the top left, the badge at the top right, and the small overlap picture (read out "Overlap", no word shown) sits just left of the badge, with the badge where it is in one child's view.

## Session 22, Dec 10, 2026: page addresses [session22-addresses] (replaces the older wording above where they differ)
- Every screen has its own address: home none; results `#search?…` with the search and every filter in use (city, age, from, to, type, loc, near, name, posted, care, meals, overnight, new) and nothing else; `#camp-<id>` for a camp, a provider page and a program; `#calendar`, `#saved`, `#family`; `#owners`; `#privacy`, `#terms`, `#admin-login` as before; any other address opens the search page. No address ever holds a child's name, the parent's email or an "@".
- A refresh stays on the same screen: the same results (cards, filter chips, count line), the same camp, provider page or program, the owner page, Privacy; signed in, My calendar, Saved camps and My family with their data (390 and 1280 px).
- Back and Forward step through the screens visited. Back from a camp opened deep in the results gives the same results with the same cards loaded, scrolled where they were; Back again goes home; Forward goes on again. Program → provider page → results by Back; the camp, provider-page and results arrows do what Back does (Forward goes on after them).
- A pasted results link shows exactly the cards, chips and count the taps showed; `#camp-` links open the camp, provider page and program; from a link, the camp's arrow goes to search.
- A link to a camp no longer listed (192, 252) shows "This camp isn't listed anymore" with "Search camps" (to the home page); the address stays.
- Signed out, `#calendar`, `#saved` and `#family` from a link (or Back) open the log-in window; after logging in that screen shows with its data and nothing else opens. Tapping My calendar in the menu signed out opens no window.
- Back closes the top open window first: the calendar entry, the date sheet before the add sheet under it, the phone's Filters sheet and menu. A window closed with its ✕ leaves no step: the next Back goes to the screen before.
- A sign-in address (`#access_token=…`) is left untouched; Privacy's arrow opened straight from a link goes home.
- Analytics: the search tapped sends one "search"; Back, Forward, a refresh and a pasted link send none, and the site sends no page view of its own.
- `page.mjs` (Session 22): `reload()` opens the site's own address again (a visitor coming back), as its comment always said; `refresh()` is the real refresh that keeps the screen. `goHome()` ends at the top of the home page, as before (the results arrow is now Back, which puts home back where it was scrolled).

## Session 23, Dec 11, 2026: usability-test fixes [session23-usability]
- An owner whose latest edit request was rejected sees "Your last changes were not published. Your live listing is unchanged. Email hello@popcamps.one if you have questions." on the dashboard, also after a refresh; after sending a new edit it is gone and "under review" shows.
- P's Reject asks "Reject these changes?" first; Cancel leaves the request pending and on the page; "Reject changes" rejects it. Approve & publish does not ask.
- "Add to my calendar": the active child is preselected as before, also when no child fits. A child outside the camp's ages (or the chosen session's own ages) gets "[Name] is [age]; this camp (session) is for ages …. You can still add them.", and adding still works. No ages listed: no warning.
- A signed-in owner or P opening a camp link, a contact link or home stays there; "Camp dashboard" / "Review edits" in the menu opens the dashboard; a refresh on #owner / #admin stays there. Parents see no such entry; logged out, it is gone.
- A fresh magic link and a fresh invite link (the address cleared as soon as Supabase starts, only INITIAL_SESSION) open the owner dashboard; P's magic link opens the review page.

## Session 24, Dec 11, 2026: owners are not asked for a price [session24-hide-price]
- The owner dashboard's Summer 2027 section shows no Price field, and a stored price is not loaded into the page.
- "Send for review" never sends price_text, also when a script fills in or clears the hidden field; a stored price and nothing else changed gives "Nothing has changed yet." and sends nothing.
- Approving an owner's request leaves the stored price unchanged; the review page lists no price for such a request.

## Session 25, Dec 11, 2026: should-fix round [session25-should-fix] (replaces the older wording above where they differ)
- The footer shows this year; Terms' date line looks like Privacy's; Privacy's four links go to #family.
- A used or expired emailed link opens "This link doesn't work anymore" with a new reset link right there, and the owner login for camp owners; the error leaves the address, a refresh doesn't repeat it, the service's own words never show, and a signed-in parent stays signed in.
- Set a new password: typed twice; a mismatch saves nothing. Closed without saving: signed out, also after coming back; the old password still works.
- Log-in and password messages stay until something is typed; a window opened again starts clean.
- The age warning sits between the child picker and the dates; a session's own right under the sessions; never both.
- The review page links each camp (new tab) and shows its ID and city; a camp no longer there says so.
- An age search never returns a camp with no ages; "Any age" does; one-sided ages and 2027 session ages count.
- Log out shows the home page at the tap, also when the service is slow or doesn't answer; only this device; a log-in right after waits for it and stays.
- One list of 9 camp types in the dashboard, the Change form and the old hidden form; a camp's own other value stays chosen and isn't sent as a change.

## Session 26, Dec 11, 2026: the new logo [session26-logo]
- The logo is one button named "PopCamps" that goes home, by click and by keyboard; its separate letters are hidden from screen readers.
- "Pop" is teal (3:1 or better on the top bar, day, evening and night), "Camps" the ink color; size, weight, width and level as before.
- The letters of "Pop" hop once when the page opens, on mouse hover and on keyboard focus; never on a tap, on a change of screen, or with "reduce motion".
- The tab icon is a drawn teal P on deep green.

## Session 27, Dec 12, 2026: many sessions, shown by week [session27-weeks]
- From 20 sessions on, the camp page lists its weeks ("Jul 10–16", "13 programs"), all closed at first; a tap, or Enter, opens or closes one. The header says "8 weeks, 73 programs". Under 20: the plain list and "N sessions".
- A session belongs to the week it starts in; a Saturday or Sunday start to the Monday after it. Inside a week the name has the whole row; dates show, after the ages, only when they aren't the week row's ("… · Ages 14–17 · Jul 10–23 · 2 weeks"). An age, grade or date range is never split across lines, here and in the plain list. Every session is listed exactly once.
- A week without camp is a plain row: no button, no arrow.
- Each week is a real button that says whether it is open; the site's focus ring shows; no motion with "reduce motion"; fits at 320 px.
- Open weeks stay open when the page is drawn again; another camp and back: closed.
- "Add to my calendar" still offers every session.

## Session 28, Dec 12, 2026: My family without children [session28-family-empty]
- No children (signed out or in): one full-width box, the same look as "No saved camps yet": "No children yet", "Add a child to plan their summer.", and the green "+ Add a child", 24 px above "Account".
- One or more children: the list and the plain white "+ Add a child"; the box leaves nothing behind and moves nothing.
- It is always the same one button: never two, and the keyboard stays on it after adding a child or cancelling. The first child and the removal of the last one change the page without a reload. My calendar keeps its own button.

## Session 29, Dec 12, 2026: the Privacy policy and the Terms say what PopCamps does [session29-legal]
- Both pages say "Last updated December 12, 2026", in the same look. Headings, numbering, contents and links are as before.
- Privacy: no usernames, file storage, browser storage or "permanently deleted"; camp owners send changes through a form or, once approved, log in with a one-time link; a child's profile needs an account; "Clear my data" deletes from the active database and copies may remain in private backups; GitHub Pages, Google Fonts and jsDelivr, Microsoft Outlook, Porkbun and Anthropic (Claude) are listed. Google gets no names or email address; the city and age of a search are measured.
- Terms: camp owners send camp information, reviewed before it appears; no "Contributions", usernames, photos or comments; no promise of backups.

## Session 31a, Dec 12, 2026: a new password needs 8 characters [session31a-password]
- Sign-up and "Set a new password" say "Min. 8 characters". A shorter one says "Password must be at least 8 characters.", the field gets its red outline and nothing is saved or sent. Same rule as Supabase's own setting.
- Logging in never checks the length: an account with an older, shorter password still works.
- At 320 px both forms fit, with the hint and the message whole.

## Session 31, Dec 13, 2026: a sign-in that ended, other tabs, hearts before sign-up [session31-signin]
- The sign-in has ended (another tab, another device) and the parent changes something (note, registered, camp, heart, child, "Clear my data"): nothing changes, "You’ve been logged out, so nothing was changed. Log in and try again.", and the log-in window opens. Text being typed is lost. Logging in brings everything back. It never says "saved", "removed" or "cleared" then.
- The sign-in can't be renewed without a connection: the usual retry message; still signed in.
- An entry already removed on another device: a change says "Nothing was saved: this is no longer in your account. Please reload the page."; removing it works.
- Logged out in another tab: at once, or on coming back to this one, the children, windows and email are gone: "You’ve been logged out." Public pages, the calendar and My family stay open; the camp owner's dashboard and the review page make way for the home page, with nothing typed and no request left.
- Another person logs in, in another tab: "You’re now logged in as …", and only their data shows.
- The reset link: only the tab it opened asks for a new password.
- Hearts tapped while signed out are stored at sign-up or log-in, each once; if that fails they go off and the retry message shows. A reload before that still loses them.
- "Clear my data" signs out on this device also when the service doesn't answer. Other devices stay signed in to the then empty account.

## Session 32, Dec 13, 2026: messages, leaked passwords, limits [session32-security]
- The page loads one exact version of the Supabase code, with its fingerprint.
- Owner login: no login for this email: "We couldn’t find a camp owner login for this email. Email hello@popcamps.one and we’ll help."; no connection: "That didn’t work. Check your connection and try again."
- Too many tries (owner login, sign-up, log-in, reset link, new password): "Too many tries. Wait a few minutes and try again."
- Sign-up and "Set a new password" with a password from a known data leak: "This password has appeared in a data leak. Please choose a different one.", the field marked, nothing saved. Only 5 characters of its code are sent. The service down or slow: the parent goes on, after at most 3 seconds. The window closed meanwhile: no account, no new password. Logging in never asks.
- Fields stop at their length limit (child 40, note 1,000, camp name 120, description 2,000 …).
- Logging out, here or in another tab, empties the owner login box.
- Both legal pages carry the date Session 32 was merged; the Privacy policy names Have I Been Pwned (this replaces the date and the provider list of Session 29).

## Session 33, Dec 13, 2026: limits in the database [session33-limits]
- The fake database has the 13 rules live since Dec 13, 2026: lengths of a child (name 60, age 10, emoji 20), a profile (name 120, zip 20), a calendar row (note 1,200, dates 30) and an edit request (60,000 bytes, status 20, photo lists 2,000 bytes each), and a calendar row only with a child of the same parent. The most allowed is stored, one more is refused.

## Session 34, Dec 15, 2026: the calendar and family say what is true [session34-family]
- Several sessions of a camp on an entry's dates with different names: the card shows the dates and no session name. One session, or all with the same name: the name, as before.
- Until the family is read (with the camps), My calendar, Saved camps and My family say "Loading your calendar…" / "…saved camps…" / "…family…"; if it can't be read, "Could not load your …" with "Try again". Never "empty" or "No children yet" then, and no "+ Add child". "Add to my calendar" meanwhile: the message, no form. Signed out: the empty screens as before.
- Logging in from "+ Add a child" while the camps load: the child form opens once the family is here (once). From "Add to my calendar": the add window. The family can't be read: the message only.
- A camp no longer listed stays on the calendar: "This camp isn’t listed anymore", its dates and note; its window: "It may have closed or been removed from PopCamps. <child>’s dates and any note you wrote are still here.", registered, dates, note, Save and "Remove from calendar" (no camp page, no calendar file). In an overlap: "a camp that isn’t listed anymore". Saved camps: "1 saved camp isn’t listed anymore. Remove".

## Session 35, Dec 15, 2026: the session picked and the camp's name are stored [session35-sessions]
- Adding with a session chip stores that session; the card says "Jul 5–9 · Robots" (and its hours), also when another session has the same dates. An entry without a stored session (older, or dates typed when several sessions share them), or whose session is gone: Session 34's rule.
- New dates in the entry window: the stored session stays if it has them; else the one session on them; else none.
- Same camp, same child: refused ("Already on Maya's calendar for …") when the dates clash. Not a clash: daily hours known for both and apart (morning + afternoon); one ending on the day the other starts, both longer than a day, unless both have known daytime hours that meet (an overnight changeover is fine; a day camp twice that day is not). The same rule decides "Overlap" on the calendar and in the entry window, also between different camps.
- A removed camp is named: "Camp Firwood — isn’t listed anymore"; in an overlap "Camp Firwood (not listed anymore)"; saved: "Camp Firwood and Little Owls aren’t listed anymore. Remove". Without a stored name: Session 34's words.
- The stand-in database has the Session 35 columns and rule (`schedulesUnique: 'session35'`, the default; NULLS NOT DISTINCT). ON DELETE SET NULL of `session_id` is not modelled.

## Session 43, Dec 29, 2026: the back arrows lead to the screen before [session43-back-arrows]
- Results, camp page and provider page: the arrow does what the phone's Back does, wherever the parent came from (My calendar, Saved camps, home, results, a provider page, a program, the owner page): the same child or "All kids", about the same scroll. This replaces "the camp's arrow goes to search" except where nothing came before.
- Opened straight from a link: as before (home; the results when a search is there). Still right after a refresh.
- The arrow is named for where it leads: "Back to home", "… results", "… My calendar", "… Saved camps", "… <camp>", "… the owner page"; only "Back" when that isn't known (an address typed over another screen).
- No two arrows go round in a circle: a camp reached with its contact page's arrow (that page opened from a link) goes on to home; a camp opened from the owner thank-you goes to the owner page, which has no arrow.

## Session 45, Dec 31, 2026: the Location chips are the cities of the search [session45-city-chips]
- The highlighted chips alone decide the cities of the results. A search highlights the typed city (every city that part of a name matches) and, with "Include nearby cities", the cities near each of them that have camps. Highlighted chips come first and are in view at 320, 390 and 1280 px; chips never move under a tap.
- A tap adds or removes that one city, also with nearby on. A city turned off stays off (other filters, the same search again, another age, a camp and Back, a refresh, signing in) until another city is searched, the checkbox is ticked again, or "Clear all". A city and another city's chip together show both, never zero.
- The searched city turned off: the box empties, the checkbox goes off, its nearby cities stay as cities of their own. The last chip off: all of Washington. The last nearby city off: the checkbox goes off.
- The checkbox adds and removes only its own group. ✕ on the searched city's tag takes its nearby cities along; ✕ on "Nearby cities" unticks the box.
- Words: "Kenmore and nearby", "Kenmore and some nearby" (tag "Some nearby cities"); part of a name: the cities' names, three at most, then "+ N more".
- "WA": all of Washington, no chip. "Washington" or an unknown town: no chip, no camps; a chip tapped then replaces the text.
- Address: `loc` = cities tapped, `off` = cities turned off (adds to Session 22's list). "Clear all": the typed city alone, nearby off.
