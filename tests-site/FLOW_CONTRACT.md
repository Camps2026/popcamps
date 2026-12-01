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
- "Clear My Data" asks first; if it fails the parent is told, stays signed in and keeps the data; when it works the children, calendar and profile are gone and the parent is signed out.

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
- Each child's calendar shows that child's camps with the right dates; the list shows the same entries.
- Everything is in summer 2027: full summer = the 14 Mondays Jun 7 to Sep 6; no 2025 or 2026 in the calendar or the add-camp window, also for a camp without dates; a camp without chosen dates is placed in 2027.
- "Find a camp" in an open week searches that week (Monday to Friday).
- Overlaps are marked for the same child only, and only on the entries that overlap, not on another week of the same camp.
- Dates can be changed: really saved; a change that would overlap the same camp is refused; moving to a free week, or keeping part of its own, works.
- A note is really saved, survives a reload, and can be emptied; a failed save says so, keeps what was typed, and does not show it as saved.
- Marked registered / not registered is saved, from the entry and from the list.
- Removing one entry removes only that one, from the entry and from the list.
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

## Database rules the site must live with [harness, constraint]
- OLD rule (one row per child and camp): a second week shows the retry message; nothing is added, nothing is lost.
- NEW rule (child, camp and dates): a second week is stored; an exact repeat is still refused, also when it was added in another tab.
- The fake database has the real keys, required columns, unique rules, links (deleting a child deletes its rows; deleting a login deletes everything of that person) and "own rows" security, from the schema snapshot of 2026-11-30.
- No test reaches the network or Supabase.

## The whole journey [journey], one child and two, both rules
- Sign up → add child(ren) → week 1 → week 2 of the same camp → an overlapping week is refused → change a week's dates → note → registered → reload → log out → log in → everything is still there → remove one week → rename the child → remove the child and its entries → reload → still so.

## What a redesign may have to touch besides `page.mjs`
- Failure tests name the stored step that fails (e.g. `user_schedules.delete`). If the redesign stores things in another order, P decides whether that test's step changes; the guarantee does not.
- One test breaks the account box through the site's function `renderProfileAccount` (in `page.mjs`); it stops with a clear message if that function is gone.
- Words the tests check on purpose (messages, "Added for Maya (Jul 5–9)", "Add to My Calendar") are behavior. A new wording is P's decision.
