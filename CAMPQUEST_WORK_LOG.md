# CampQuest Work Log

## Project Overview
CampQuest is a Seattle/PNW summer camp directory for parents. Single `index.html` file, no build tools. Database is Supabase (PostgreSQL), deployed on GitHub Pages.

- **Repo:** https://github.com/Camps2026/campquest
- **Supabase project:** CampsQuest (production)
- **Table:** `camps` — 828+ rows as of Mar 2026
- **Supabase URL:** `https://ikhvkrbwwnapeofqpxdb.supabase.co`
- **Publishable key:** `sb_publishable_YPY0o2fRbGoDP1CBFoZb-A_11ucDenw` (safe for frontend)
- **Local file:** `~/Documents/campquest/index.html`

---

## Database Structure

### `camps` table key columns:
| Column | Description |
|---|---|
| `camp_name` | Name of the camp |
| `camp_type` | Type (Sports, Arts, STEM, etc.) — can be compound e.g. "Academic, Variety" |
| `city_state` | e.g. "Seattle, WA" |
| `display_type` | `standard`, `umbrella`, or `sub-program` |
| `parent_camp_id` | For sub-programs: stores the `camp_name` of the parent umbrella |
| `session_dates` | Comma-separated date ranges e.g. "Jun 22–26, Jun 29–Jul 3" |
| `hours` | e.g. "9am–3pm" |
| `subject_tag` | Used for tagging (Bike, etc.) |

### Display type counts (as of Mar 23, 2026):
- `standard`: 431
- `sub-program`: 399
- `umbrella`: 32

---

## Umbrella / Sub-Program Structure

Some camps have multiple venues. These are structured as:
- One **umbrella** row (`display_type = 'umbrella'`)
- One or more **sub-program** rows (`display_type = 'sub-program'`, `parent_camp_id` = umbrella's `camp_name`)

### SQL pattern to add a new umbrella + sub-program:
```sql
-- Step 1: Convert existing row to umbrella
UPDATE camps
SET display_type = 'umbrella'
WHERE camp_name = 'EXACT CAMP NAME HERE';

-- Step 2: Insert venue as sub-program
INSERT INTO camps (camp_name, camp_type, city_state, website_url, age_min, age_max,
  registration_type, overnight_camp, before_after_care, meals_available,
  listing_status, priority, display_type, parent_camp_id, subject_tag, session_dates, hours)
VALUES (
  'Venue Name',
  'Sports', 'City, WA',
  'https://example.com',
  '2', '12', 'External Website', 'No', 'No', 'No',
  'Unclaimed', 'High', 'sub-program',
  'EXACT PARENT CAMP NAME',
  'Tag',
  'Jun 22–26, Jun 29–Jul 3',
  '9am–3pm'
);
```

### Useful Supabase queries:
```sql
-- Check all umbrella camps and their sub-program counts
SELECT u.camp_name, u.city_state, COUNT(s.id) AS sub_program_count
FROM camps u
LEFT JOIN camps s ON s.parent_camp_id = u.camp_name AND s.display_type = 'sub-program'
WHERE u.display_type = 'umbrella'
GROUP BY u.camp_name, u.city_state
ORDER BY sub_program_count ASC, u.camp_name;

-- Check sub-programs for a specific camp
SELECT camp_name, display_type, parent_camp_id, session_dates
FROM camps
WHERE parent_camp_id = 'EXACT CAMP NAME HERE';

-- Check all distinct display_type values
SELECT DISTINCT display_type, COUNT(*) as count
FROM camps GROUP BY display_type ORDER BY count DESC;
```

---

## Pedalheads Bike Camps — Data Entry (Mar 2026)

SQL was generated for these — **do not re-run**, already in database:

### Bothell ✅
- Umbrella: `Pedalheads Bike Camp – Bothell`
- Venue: UW Bothell Campus (Discovery Hall)
- Sessions: Jun 22–26, Jun 29–Jul 3, Jul 6–10, Jul 13–17, Jul 20–24, Jul 27–31, Aug 3–7, Aug 10–14, Aug 17–21, Aug 24–28
- Hours: 9am–3pm

### Vancouver ✅
- Umbrella: `Pedalheads Bike Camp – Vancouver`
- Venue: East Vancouver Community Church
- Sessions: Jun 23–26, Jun 29–Jul 3, Jul 6–10, Jul 13–17
- Note: North Vancouver venue was intentionally excluded.

### Woodinville ✅
- Umbrella: `Pedalheads Bike Camp – Woodinville`
- Venue: Bear Creek United Methodist
- Sessions: Jun 22–26, Jun 29–Jul 3, Jul 6–10, Jul 13–17, Jul 20–24

---

## Front Page UI Changes (Mar 23, 2026)

All changes made to `~/Documents/campquest/index.html`.

### Hero / Search Bar
- Removed subheadline "Browse camps. Find the perfect fit and connect directly with camp staff."
- Removed emoji icons from all search field labels (📍 🎂 📅)
- Location field: now uses `<datalist>` autocomplete — cities populate from Supabase on load
- Location field: placeholder changed to "City"
- Location field: added ✕ clear button (appears when user types, clears field on click)
- Age field: changed from age ranges (4–6 yrs) to exact ages 1–17
- Start Date: when user selects a start date, End Date auto-sets to the next day (only if end date is empty or earlier)

### Filters Panel
- Filter panel is now scrollable (`max-height` + `overflow-y:auto`) — "Options" section is reachable
- Added **Search by Name** input at the top of filters
- **Camp Type** chips updated:
  - Removed: Day Camp, Swimming, Science, Writing, Media, Health
  - Added: Academic, Variety
  - Changed: "Outdoor" → "Outdoor / Nature"
- Removed **Registration Method** filter entirely
- Added **Location** filter — chips auto-populate from database cities; "Multiple locations, WA" excluded
- Added **Date Range** filter (Start + End date inputs)
- Renamed **Amenities** → **Options**

### Camp Cards
- Removed "Camp site" button from regular camp cards
- Fixed umbrella label overlap with camp type badge
- Card top colors are now type-specific:

| Camp Type | Color |
|---|---|
| Sports | #185FA5 (blue) |
| Arts | #534AB7 (purple) |
| STEM | #BA7517 (amber) |
| Outdoor / Nature | #2D6A4F (forest green) |
| Music | #C1440E (red) |
| Dance | #D4537E (pink) |
| Cooking | #3B9E6A (teal) |
| Academic | #5F5E5A (slate) |
| Variety | #7B3FA0 (purple) |
| Neurodiversity | #0F7E9E (teal-blue) |

- Compound camp types (e.g. "Academic, Variety") now use the **first type's color** instead of falling back to default

### Data Cleanup
- Deleted duplicate: `UW Youth & Teen Programs` (kept `UW Robinson Center – Summer Programs`)

---

## Camp Detail Page Changes (Mar 23, 2026)

### Layout Redesign
- Replaced tall hero + sidebar layout with compact banner + facts strip + scrollable body
- New structure: `.detail-banner` (160px color bar) → `.detail-header` (camp name) → `.detail-facts-row` (Ages, Hours) → `.detail-body` (sessions + CTA card)
- Removed duplicate website links from detail page

### Session Dates Display
- Sessions now render as individual lines (one per date entry), not a clump
- Each line styled with left border in moss green, sky blue background
- Price info stripped from display using `stripPrice()` function (e.g. "$585" removed)
- `isLikelySessionItem()` filter added — removes junk text (addresses, financial aid notes, early bird promos) while keeping real session entries; falls back to showing all if filter removes everything

### CTA Button
- Button text changed from "Visit Camp Website" → **"Check Availability & Register"**
- Sub-program button also updated to "Check Availability & Register ↗"
- Explainer text updated: "Spots may fill up — click below to check current availability and register on camp website."

### Hours Default
- Camps with NULL hours in Supabase previously showed "9am–3pm" as a default
- Changed fallback to **"See website"** so parents aren't misled

### Search by Name Filter
- Added ✕ clear button inside the Search by Name input in the filters panel
- Button appears when user types, clears field and re-runs filter on click

---

## Database Updates (Mar 23, 2026)

### Session Dates Added / Fixed
| Camp | Action |
|---|---|
| Alki Adventure Camp – SUP (West Seattle) | Added 13 weekly sessions: Jun 8–12 through Aug 31–Sep 4 |
| Camp Koinonia | Added 9 sessions: Jun 22–26 through Aug 17–21 |
| Woodland Park Zoo Camps | Added 9 sessions Jun 22–Aug 28 (Jul 13–15 is 3-day week); hours set to 9am–3:30pm |
| Camp Solomon Schechter | Reformatted session_dates from pipe-separated to comma-separated for proper display |
| Bellevue Children's Academy Summer Programs | Added full 8-session schedule (Jun 15–Aug 7); hours set to 8:30am–3pm |
| Pacific Northwest Ballet Summer Programs | Updated URL, ages (12–18), session (Jul 6–Aug 7, 5-week intensive), overnight=Yes |

### Umbrella Conversions
**Camp Kirby** — converted from `standard` to `umbrella` with two sub-programs:
- `Camp Kirby – Overnight Camp` (ages 6–18, Jun 28–Aug 14, 7 sessions + weekend stays, overnight=Yes)
  - Website: https://www.campfiresamish.org/camp-kirby-resident-camp/
- `Camp Kirby – Day Camp` (ages 6–14, Jun 29–Aug 14, 7 sessions, 9am–4pm, overnight=No)
  - Website: https://www.campfiresamish.org/camp-kirby-day-camp/

---

## Database Updates (Mar 25, 2026)

### New Capability: Direct Supabase API Access
Claude can now read and write directly to the Supabase database via the REST API using curl — no more copy/pasting SQL. All database edits below were made this way.

### Camps Removed
| Camp | Reason |
|---|---|
| Camp Cispus | Removed per owner |
| Cispus Learning Center | Removed per owner |
| Seattle Country Day School Summer Programs | Removed per owner |
| Seattle Art Museum Summer Workshops | Removed per owner |
| Kirkland Tennis Center Summer Camps | Removed per owner |
| Seattle Youth Ballet Summer Intensive | Removed per owner |
| Seattle Adaptive Sports Youth Camps | Removed per owner |
| Woodland Park Zoo ZooCrew | Duplicate/superseded by main Woodland Park Zoo Camps entry |

### Camps Added (New)
| Camp | City | Notes |
|---|---|---|
| Camp Galileo – Bellevue | Bellevue | Ages 5–14, Jun 22–Jul 24, before/after care |
| Camp Galileo – Burien | Burien | Ages 5–14, Jun 22–Jul 24, before/after care |
| Camp Galileo – North Seattle | Seattle | Ages 5–14, Jun 22–Jul 24, before/after care |
| Camp Galileo – Seattle (Madison Valley) | Seattle | Renamed from "Camp Galileo", same details |
| Seattle ReCreative Summer Camps – Greenwood | Seattle | Arts, Jun 15–Aug 28, 9am–1pm (aftercare to 3pm), Ages 4–10 |
| Seattle ReCreative Summer Camps – Georgetown | Seattle | Arts, Jun 22–Aug 28 (no camp weeks 1 & 3), same details |
| Seattle Gymnastics Academy – Summer Fun Camps (Ballard) | Seattle | Sports, Jul 6–Aug 28, Ages 3–10 |
| Seattle Gymnastics Academy – Summer Fun Camps (Burien) | Burien | Same details |
| Seattle Gymnastics Academy – Summer Fun Camps (Columbia City) | Seattle | Same details |
| Seattle Gymnastics Academy – Summer Fun Camps (Lake City) | Seattle | Jun 22–Aug 21 (different dates) |
| Seattle Gymnastics Academy – Summer Fun Camps (Mill Creek) | Mill Creek | Same as Ballard |
| Tennis Center Sand Point – Junior Summer Camps | Seattle | Sports, Jun 22–Aug 21, Ages 5–18, 9:30am–12:30pm or 1–4pm |
| TOPs Summer Camps at Eastside Tennis Center | Kirkland | Sports, 10 weeks Mon–Thu Jun 22–Aug 27, Ages 4–14 |
| ARC School of Ballet – Student Summer Intensive (Seattle) | Seattle | Dance, Ages 11–23, Jul 6–Aug 21 |
| ARC School of Ballet – Summer Intensive (Leavenworth) | Leavenworth | Dance, Ages 13–17, Jul 27–31 |
| Mariners Diamond Camps – Magnuson Park (Seattle) | Seattle | Sports, Jul 6–9 |
| Mariners Diamond Camps – Starfire Sports Complex (Renton) | Renton | Sports, Jul 6–9 |
| Mariners Diamond Camps – Puyallup Valley Sports Complex (Puyallup) | Puyallup | Sports, Jul 13–16 |
| Mariners Diamond Camps – Moshier Memorial Park (Burien) | Burien | Sports, Jul 13–16 |
| Mariners Diamond Camps – Capitol Little League (Olympia) | Olympia | Sports, Jul 27–30 |
| Mariners Diamond Camps – Rainier Playfield (Seattle) | Seattle | Sports, Jul 27–30 |
| Mariners Diamond Camps – Union High School (Vancouver) | Vancouver | Sports, Aug 3–5 |
| Mariners Diamond Camps – Meadowdale (Lynnwood) | Lynnwood | Sports, Aug 10–13 |
| Mariners Diamond Camps – Marymoor Park (Redmond) | Redmond | Sports, TBD |
| Mariners Diamond Camps – Northshore Athletic Fields (Lake Stevens) | Lake Stevens | Sports, Jul 20–23 |

### Camps Updated
| Camp | Changes |
|---|---|
| Camp Hamilton | Removed time info from session dates; hours → "See website" |
| Camp Hamilton | Removed all ($1,240) pricing from session dates |
| Villa Academy Summer Camps | Session dates → Jun 22–Jul 31; before/after care → After Care Only; Ages → 4–17 |
| Wing Luke Museum Youth Camps | Hours → 9:30am–4pm |
| Emerald City Karate Camps | Hours → 9am–4pm |
| Redmond Parks & Recreation Summer Camps | URL updated; session dates → Jun–Aug; Ages → 6–12 |
| Kirkland Parks – Junior Summer Day Camp | URL updated to PDF; session dates → Jun 23–Aug 29; Ages → 3–18 |
| Seattle Prep Panther Summer Camps | Hours → 8:30–11am or 12–2:30pm; before/after care → After Care Only |
| Bush School Summer Programs | Session dates → Jun 15–Aug 14; Ages → 7–18; hours → Varies; overnight → Yes; meals → Yes |
| Rain City Fencing Center Camps | URL updated; session dates → Jul 13–Aug 21; hours → 9am–12pm or 1–4pm; Ages → 8–18 |
| Moss Bay Kids Camps | URL updated; session dates → Jun 8–Aug 28; hours → 8:45am–3:15pm; before/after care → After Care Only |
| Mariners Diamond Camps (all 6 existing) | Hours → 9am–3pm; age_min → 4 |
| Sound FC Soccer Camps | Session dates cleared |
| Northwest Boychoir Summer Camps | URL updated; session dates → Jul 20–24; hours → 10am–2pm; Ages → 5–7 |
| Seattle ReCreative Summer Camps – Greenwood | Full themed session schedule added (11 weeks) |
| Seattle ReCreative Summer Camps – Georgetown | Full themed session schedule added (9 weeks) |
| School of Rock Bellevue Summer Camps | Full 10-camp schedule added; hours → 9am–3pm (Rookies 10am–2pm); Ages → 6–18 |
| Kirkland Arts Center Youth Camps | Full 9-week themed schedule added; hours → 9am–3pm |
| Bricks 4 Kidz Camps Thurston County | URL updated; "(reg opens 5/11)" removed from session dates |
| Seattle Area German American School Summer Camps | City corrected to Seattle; session dates updated (4 themed summer weeks); hours → 9am–1pm or 9am–3pm; Ages → 2–10 |
| Lakeside School Summer Programs | Ages → 8–18; full schedule for all 5 program tracks added; hours → Varies |
| Seattle Girls' Choir Summer Camps | Cleaned up session dates (removed prices, grades, times) |
| Seattle Youth Symphony Orchestra Summer Music | City corrected to Shoreline; Ages → 6–15; session dates updated with both sessions; hours added |
| Seattle Humane Youth Camps | URL updated; Ages → 7–14; hours → 8:30am–3:30pm Mon–Thu; full session schedule for Kids and Teen programs |
| SAMBICA | Removed all "(FULL)" from session dates; reordered chronologically |
| Camp Edward | URL updated to Cub Resident Camp page; session dates → 5 sessions Jul 23–Aug 23; Ages → 6–12 |
| Black Lake Bible Camp | Session dates updated with Pathfinders (Gr 1–6) and Explorers (Gr 7–9) programs; Ages → 6–15 |
| Miracle Ranch | URL updated; session dates → 3 programs (Teen Weekend, Middle School, Junior Camp); Ages → 9–18 |
| Lazy F Camp & Retreat Center | URL updated; full day camp schedule (8 themed weeks) + overnight camps (7 programs) added; Ages → 6–19 |
| Village Theatre KIDSTAGE – Issaquah | URL updated; financial aid → Yes; full session-by-session schedule Jun 22–Aug 14 added |
| Gage Academy of Art Youth Camps | URL updated; session dates → Jun 26–Aug 28; hours → 9:30am–3:30pm; before/after care → Yes; Ages → 6–18 |
| Seward Park Audubon Nature Camps | URL updated; Ages → 6–9; hours → 9am–3pm; 7 named sessions Jun 22–Aug 14 |
| Seattle Mountaineers – Summer Camps | overnight → Yes; Ages → 6–15; full day camp + overnight camp schedule added; meals → Yes |
| Woodland Park Zoo Camps | URL updated; before/after care → Yes; hours updated |
| Seattle Girls' School – Beginner Volleyball Camp | Hours → 9am–12pm |
| Seattle Girls' School – SGS Rock Camp | Hours → 9am–4pm |
| Seattle Girls' School – Beginner/Intermediate Volleyball Camp | Hours → 1–4pm |
| Seattle Girls' School – STEAM Camp | Hours → 9am–3pm; before/after care → Yes |
| Northwest Boychoir Summer Camps | URL, dates, hours, ages corrected |
| Play-Well TEKnologies – Shoreline | Full session schedule with camp names added; hours added; age max → 14 |
| Play-Well TEKnologies – Mercer Island | Full session schedule with camp names added; hours added |
| Play-Well TEKnologies – Kent | Full session schedule with camp names added; hours added |
| Play-Well TEKnologies – Issaquah | Full session schedule with camp names added; hours added |
| Play-Well TEKnologies – North Bend | Full session schedule with camp names added; hours added |
| Play-Well TEKnologies – Covington | Full session schedule added; hours added; age max → 8 |
| Play-Well TEKnologies – Federal Way | Session details added; hours → 9am–12pm |
| Play-Well TEKnologies – Friday Harbor | Reformatted to consistent style; hours → 9am–12pm or 1–4pm |
| TOPs Summer Camps at Eastside Tennis Center | URL corrected to topskirkland.org/summercamps |
| Seattle Gymnastics Academy (all 5 locations) | Renamed from "Seattle Gymnastics Boosters Camps" to consistent naming format |
| Lakeside School Summer Programs | Ages corrected; full multi-program schedule added |

### Data Cleanup
- Removed 10 duplicate Pedalheads – Sand Point Elementary School entries (kept id 891)
- Noted multi-location naming convention: same-city locations use "Camp Name – Neighborhood" format (consistent with iD Tech, Arena Sports, Code Ninjas pattern)

---

## Database Updates (Mar 25, 2026) – Session 2

### New Entries Added
| Camp | Details |
|------|---------|
| Village Theatre KIDSTAGE – Everett (id:1332) | New entry; Arts; Everett WA; ages 5–18; 8 weeks Jun 22–Aug 14 with full session listing |
| Wise Camps – Bellevue (id:1333) | New entry; STEM; Bellevue WA; ages 4–14; Jul 13–17, 20–24, 27–31; 9am–3:30pm |
| IncrediCamps – Bothell (id:1334) | New entry; Variety (filmmaking, robotics, arts, music); Bothell WA; ages 7–13; 6 weeks Jun 22–Jul 31; Morning 9am–12pm / Afternoon 1–4pm |

### Removed
- City of Bellevue Parks – Summer Camps (id:180)
- WSU Cougar Baseball – Youth Development Camp (id:215)
- Nike Soccer Camp – Tacoma / Meeker Middle School / Tacoma Stars (id:203)
- Kirkland Parks – Yoga Camps (id:357)
- Kirkland Parks – Girls Flag Football League (id:367)

### Updated
| Camp | Changes |
|------|---------|
| Village Theatre KIDSTAGE – Issaquah (id:174) | Full session listing added from user-pasted data |
| Wise Camps – Issaquah (id:175) | Hours → 9am–3:30pm; age min → 4; URL → wisecamps.com/issaquah-summer-camps/ |
| FISH Thrills & Gills Nature Camp (id:176) | URL updated; 3 age-specific session camps added; ages → 4–10; financial aid → Yes; hours → See website |
| PRO Club Bellevue – Youth Camps (id:178) | Confirmed accurate; no changes needed |
| Stroum Jewish Community Center (SJCC) – Summer Camps (id:179) | URL → sjcc.org/j-camp; all 9 weekly sessions added; hours → 9am–4pm (extended care 7:30am–6pm); ages → 4–16; financial aid → Yes |
| Nike Golf Camp – Seattle University (id:184) | Ages → 10–18; meals → Yes; overnight → Yes; hours → See website |
| Redmond Ridge Junior Golf Camps (id:185) | Ages → 7–16; session dates simplified to "2026 dates not yet published" |
| Snohomish Valley Golf Center – Junior Golf Camps (id:186) | URL updated; all 10 Tue–Thu sessions added (Jun 23–Aug 27); hours by age group added |
| Nike Golf Camp – Battle Creek Golf Course (id:187) | Added Jul 13–16 session; hours by age group; ages → 7–17; meals → Yes |
| Woodinville Sports Club – Golf & Adventure Summer Camps (id:189) | Ages → 3–18; session dates cleaned up; hours → Half-day or full-day |
| Nike Golf Camp – Hawks Prairie Golf Club (id:190) | Sessions corrected to Jun 22–25, Jul 13–16, Aug 3–6; hours → 9am–12pm; ages → 8–15 |
| PGA Junior Golf Camp – Esmeralda Golf Course (id:191) | Session → Aug 11–13; hours → 8am–12pm; ages → 7–13 |
| PGA Junior Golf Camp – Club Green Meadows (id:192) | 4 sessions added; hours → AM 9am–12pm / PM 1–4pm; ages → 7–13 |
| PGA Junior Golf Camp – Tri-Mountain Golf Course (id:193) | 6 sessions added with age groups; hours → Half Day 9am–12pm / Advanced Full Day 9am–3pm |
| PGA Junior Golf Camp – Sun Willows Golf Course (id:194) | 4 sessions added; hours → 9am–12pm; ages → 7–13 |
| PGA Junior Golf Camp – Red Wolf Golf Club (id:195) | Sessions → Jun 22–25, Jul 6–9; hours → 9am–12pm |
| PGA Junior Golf Camp – Meadow Park Golf Course (id:196) | Sessions → Jul 13–17, Aug 10–14; hours → 9am–12pm; ages → 7–13 |
| PGA Junior Golf Camp – Chambers Bay Golf Course (id:197) | Hours → Half Day 12–3pm / Full Day 12–7pm by age group |
| Nike Cross Country Camp – University of Puget Sound (id:198) | Added Aug 3–6 session; hours → Day camp 9am–4pm / Overnight available; ages → 10–17; overnight → Yes; meals → Yes |
| Nike Soccer Camp – Luke Jensen Field / Vancouver (id:199) | Sessions → Jul 6–9, Jul 20–23; hours → Half Day 9am–12pm / Full Day 9am–3pm |
| Nike Soccer Camp – Western Washington Surf / Puyallup (id:200) | Hours → Half Day 9am–12pm / Full Day 9am–3pm |
| Revolution Soccer Camp – University of Washington (id:207) | Session → Jul 26–29 (Overnight & Extended Day only); hours added |
| Revolution Soccer Camp – University of Puget Sound (id:208) | Session dates and hours cleaned up to consistent format |
| Revolution Soccer Camp – Wilson Playfields / Kent (id:209) | Session → Jul 27–30 (Half Day only); hours → 9am–12pm; overnight → No |
| Mariners Diamond Camps – Funko Field / Everett (id:211) | Ages → 4–6 |
| Mariners Diamond Camps – Sehmel Homestead Park / Gig Harbor (id:212) | Ages → 7–14 |
| YMCA Camp Orkila (id:1) | URL updated; ages → 8–18; financial aid → Yes |
| NxtGen Baseball Camp – Seattle (id:216) | Hours → 9am–12pm (extended care available) |
| NxtGen Baseball Camp – Bellevue (id:217) | Hours → 9am–12pm (extended care available) |
| NxtGen Baseball Camp – Edmonds (id:218) | Hours → 9am–12pm (extended care available) |
| NxtGen Baseball Camp – Funko Field / Everett (id:219) | URL updated; hours added |
| NxtGen Baseball Camp – Cheney Stadium / Tacoma (id:220) | Hours → 9am–12pm |
| Nike Baseball Camp – Seattle University (id:221) | All 6 sessions added; hours → 9am–3pm; ages → 7–13; after care noted |
| Nike Baseball Camp – North Creek High School / Bothell (id:222) | All sessions added; hours by program type; ages → 7–18; after care → Yes |
| Nike Baseball Camp – Whitworth University (id:223) | Hours by age group; ages → 5–13; meals → Yes |
| Nike Baseball Camp – University of Puget Sound (id:224) | Added Aug 3–6 session; hours → 9am–4pm; ages → 8–17 |
| Nike Swim Camp – Seattle University (id:225) | Added Session II Jun 28–Jul 1; hours → 9am–4pm (last day 9am–12pm) |
| Nike Swim Clinic – Seattle University (id:226) | All 3 April clinic dates and hours added |
| Nike Lutes Swim Clinic – PLU Starts & Turns (id:227) | Hours → 9am–3pm; age min → 9 |
| Nike Lutes Swim Camp – PLU Summer Camp (id:228) | Hours → 9am–3pm; age min → 9 |
| Samena Swim & Recreation Club – Day Camp (id:230) | Ages → 5–12; all 9 themed weekly sessions added; before/after care → Yes |
| adidas Tennis Camp – University of Washington (id:232) | All 3 sessions added; hours added; ages → 5–18; overnight → Yes |
| Nike Tennis Camp – Seattle University (id:234) | All 4 sessions added; hours → 9am–4pm |
| Nike Tennis Clinic – Mercer Island (id:235) | URL updated; session → Jun 22–24; hours added; ages → 5–18 |
| Nike Tennis Camp – Sammamish High School (id:236) | URL updated; sessions added; hours → 9am–4pm |
| Nike Tennis Camp – Lake Stevens High School (id:237) | Hours → 9am–4pm (Thu 9am–3:30pm); ages → 5–18 |
| Seattle Shaolin Kungfu Academy – Summer Camp Bellevue (id:238) | Hours updated with all session options and extended care |
| Seattle Shaolin Kungfu Academy – Summer Camp Bothell (id:239) | Same hours update as Bellevue |
| Premier Martial Arts – Summer Camp Bothell (id:240) | Session dates → TBD |
| Combat Arts Academy – Summer Camp West Seattle (id:241) | All 10 weekly sessions added; hours → 9am–3pm; ages → 5–12; before/after care → Yes |
| Tenzan Aikido – Kids Summer Camps (id:242) | All 5 camps added with age groups and times; before/after care → Yes |
| Avid4 Adventure – Mountain Biking Camp Bellevue (id:243) | All 7 sessions with grade groups added |
| Avid4 Adventure – SUP Camp Bellevue (id:244) | All 5 sessions with grade groups added |
| YMCA Camp Colman (id:2) | All program types summarized with full date ranges; ages → 6–18; financial aid → Yes |
| Code Ninjas – Queen Anne (id:252) | URL updated |
| Deerfield Farm – Horse Camps (id:257) | All 5 youth sessions with program names and hours; ages max → 17 |
| Camp Invention – all 25 entries | Hours bulk updated to 9am–3:30pm |
| Camp Invention – North Seattle (id:266) | Hours + ages → 5–14 |
| Camp Invention – Stanwood Camano (id:267) | Hours + ages → 5–14 |
| Camp Invention – Shoreline (id:268) | Session → TBD; ages → 5–14 |
| Camp Invention – Benjamin Franklin Elementary (id:269) | Hours + ages → 5–14 |
| Camp Invention – Redmond Elementary (id:270) | Hours + ages → 5–14 |
| Camp Invention – Fryelands Elementary (id:271) | Hours + ages → 5–14 |
| Camp Invention – Eastside Catholic High School (id:272) | Hours + ages → 5–14 |
| Camp Invention – Marvista Elementary (id:273) | Hours + ages → 5–14 |
| Camp Invention – Hidden Creek Elementary (id:274) | Hours + ages → 5–14 |
| Camp Invention – Opstad Elementary (id:275) | Hours + ages → 5–14 |
| Camp Invention – Purdy Elementary (id:276) | Hours + ages → 5–14 |
| Camp Invention – Browns Point Elementary (id:277) | Hours + ages → 5–14 |
| Camp Invention – Sherman Elementary (id:278) | Hours + ages → 5–14 |
| Camp Invention – Bowman Creek Elementary (id:279) | Hours + ages → 5–14 |
| Camp Invention – Hawkins Middle School (id:280) | Hours + ages → 5–14 |
| Camp Invention – Summit Public Schools: Atlas (id:265) | Ages → 5–14 |

---

## Known Issues / To-Do
- Date filtering logic is implemented but complex (parses freeform session_dates strings) — verify it works correctly in testing
- Camp type filter uses `.includes()` match — "Sports" will match "Sports, Outdoor / Nature" camps too (intentional)
- Vancouver Pedalheads camps are Vancouver, BC (Canada) — included by owner's decision
- Hours not confirmed for Vancouver and Woodinville Pedalheads sub-programs
- Formspree integration pending — "List Your Camp" and "Claim Your Camp" forms currently show success UI but do not send emails. User needs to create a Formspree account and provide two endpoint URLs.

---

## UI / Feature Work (Mar 23–27, 2026)

All changes are in `~/Documents/campquest/index.html` and deployed to GitHub Pages via SSH push.

### Infrastructure
- **SSH key** set up (`~/.ssh/id_ed25519`) and added to GitHub — Claude can now push directly from terminal
- **Chrome DevTools MCP** configured — Claude can take screenshots and interact with the live site in Chrome for visual debugging

### Navigation & Branding
- "Sign Up" nav button renamed to **"Sign Up / Log In"**
- **"PHASE 1"** label removed from logo
- Hero section: replaced plus-sign background pattern with **small triangle pattern** at low opacity
- **"Search Camps" button** color changed to logo yellow (`#f5c842`) with dark green text

### Search Bar (Front Page)
- **End date auto-sets** to the day after start date when user picks a start date (same behavior as the Add to Schedule modal)

### Camp Detail Page
- **"Already listed?" / "Claim your camp"** section width fixed to match the "List Your Camp" section above it

### Add Child Modal (Profile Page)
- **Age field** changed from free text to a dropdown (ages 1–17)
- **Emoji/icon field** removed

### My Schedule Page — Core Fixes
- **Date picker added to all camps**: instead of selecting a session from a list, parents always enter their specific start and end dates. This prevents camps like MoPOP (Jul–Aug range) from blocking the entire summer on the calendar.
- **Schedule persists after logout**: camp schedule items (including custom dates) are saved to Supabase `user_schedules` table. Requires SQL: `ALTER TABLE user_schedules ADD COLUMN IF NOT EXISTS custom_dates TEXT;`
- **Second child's schedule** now shows correctly after adding a camp
- **"Yes / No" buttons** in the Add to Schedule modal were silently broken (a `ReferenceError` on `hasSessions`). Fixed by removing the stale variable reference.
- **Date filter false positives** fixed: sessions formatted as "Week 1: Jun 21–27" were being parsed incorrectly because `parseSessionDate` expected bare month names. Fixed by stripping the prefix and changing the fallback from `return true` to `return false`.

### My Schedule Page — Calendar Improvements
- **Saturday and Sunday** columns added (calendar now shows Mon–Sun)
- **Exact dates shown on each camp block** (e.g. "Aug 24–28") so parents can see at a glance when each camp is
- **Registration progress bar** removed from the right panel
- **Clipboard emoji** removed from "My Camps" panel title
- **"Click any block to update"** behavior: tapping a camp block opens a popup with:
  - Editable start/end dates (pre-filled, end date auto-advances)
  - Notes field (freeform text — requires SQL: `ALTER TABLE user_schedules ADD COLUMN IF NOT EXISTS notes TEXT;`)
  - "Add to Google / Apple Calendar" button (downloads `.ics` file)
  - Mark Registered / Not Yet Registered toggle
  - View camp details link
  - Remove from schedule button
- **Multiple sessions of same camp**: parents can now add the same camp multiple times for the same child (e.g., two different weeks at MoPOP). Previously the child was grayed out and unclickable. Each entry gets a unique `localId` so they can be independently edited and removed.

### My Schedule Page — Conflict Detection
- **Overlapping camps are flagged**: if two camps overlap in dates for the same child, both blocks turn **red with diagonal white stripes**
- A warning banner appears at the top of the calendar
- The popup for a conflicting camp lists which other camp(s) it overlaps with
- Conflicts are only detected within the same child's schedule (two kids at different camps at the same time is fine)

### My Schedule Page — All Kids View
- **"All Kids" tab** appears automatically when 2 or more children are added
- Shows all children's camps on one shared calendar, each child assigned a distinct color
- Faded blocks = not yet registered; full color = registered
- Legend updates to show each child's color
- Right panel groups camps by child with a matching color dot
- All popup actions work correctly from the All Kids view

### My Schedule Page — Lane Layout for Overlapping Camps
- When two camps overlap in the same week, they each get their **own row (lane)** within that week rather than one hiding behind the other
- Non-overlapping camps in the same week share a row efficiently
- A subtle dashed line separates lanes within the same week

### Mobile Responsiveness Fixes (Mar 27, 2026)
- **Hero / search bar**: horizontal padding reduced so date and age inputs no longer get cut off on narrow screens; all inputs use `box-sizing:border-box`
- **Camp detail header**: "Is this your camp? Claim listing" button now stacks below camp name on mobile instead of overflowing off-screen
- **Schedule calendar**: wraps in a horizontal scroll container on mobile so the 7-column grid is fully accessible
- **List your camp / Claim your camp pages**: horizontal padding reduced to 1rem on mobile
- **Detail and schedule pages**: overall page padding reduced on mobile

---

## Supabase SQL Reference

### Add columns required for new features:
```sql
-- Required for schedule date saving (done if schedule persistence works)
ALTER TABLE user_schedules ADD COLUMN IF NOT EXISTS custom_dates TEXT;

-- Required for per-camp notes feature
ALTER TABLE user_schedules ADD COLUMN IF NOT EXISTS notes TEXT;
```

---

## Pending / Future Work
- ~~**Formspree integration**~~ ✅ Done Mar 27, 2026
- ~~**Website rename to PopCamps**~~ ✅ Done Mar 27, 2026
- ~~**Custom domain**~~ ✅ popcamps.one purchased and configured Mar 27, 2026 — HTTPS enforcement pending
- **Google Analytics**: deferred — add once site has real traffic.
- **Resend SMTP**: for reliable password reset emails from a custom address — deferred.
- **Enforce HTTPS on popcamps.one**: check GitHub Pages Settings once SSL cert is issued.
- **session_dates cleanup**: ~66 camps still have non-date text in their session dates.

---

## Website Testing & Major Changes (Mar 27, 2026)

### Full Site Test — Results
Ran automated browser testing using Chrome DevTools MCP against the live site. All core flows tested.

**Bugs Found & Fixed:**

| Bug | Fix |
|---|---|
| Event popup (camp calendar block click) had no close button and no Escape key support | Added ✕ button (top-right, absolute positioned) and Escape key listener to the popup. Both call `closeOverlay('event-popup')` |
| After logging out, the empty schedule message showed the previously active child's name (e.g. "No camps added yet for Lily") instead of generic text | Added reset of `#sched-empty h3` text to "No camps added yet" in the `logOut()` function, before `renderProfileChildren()` is called |

---

### Website Rename: CampQuest → PopCamps
All changes made in `~/Documents/campquest/index.html`:

| Location | Before | After |
|---|---|---|
| Browser tab title | `CampQuest — Find the Perfect Camp` | `PopCamps — Find the Perfect Camp` |
| Nav logo | `Camp<span>Quest</span>` | `Pop<span>Camps</span>` |
| Registration type short code | `short:"CQ"` | `short:"PC"` |

**GitHub repo renamed:** `campquest` → `popcamps`
- New repo URL: `https://github.com/Camps2026/popcamps`
- Git remote updated locally: `git remote set-url origin git@github.com:Camps2026/popcamps.git`

**Supabase project rename:** Still named "CampsQuest" — cosmetic only, low priority.

---

### Custom Domain: popcamps.one
Domain purchased from Porkbun. DNS configured as follows:

**Porkbun DNS Records Added:**
| Type | Host | Answer |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | camps2026.github.io |

**GitHub Pages configured:**
- Custom domain field set to `popcamps.one`
- `CNAME` file committed to repo with `popcamps.one`
- **Enforce HTTPS**: not yet available — waiting for GitHub to issue SSL certificate after DNS propagates (can take up to 24 hours). User needs to return to GitHub Pages Settings and check the "Enforce HTTPS" box once it becomes clickable.

---

### Formspree Integration
Both contact forms now send real emails via Formspree.

**List Your Camp form** (`submitListing()` function):
- Endpoint: `https://formspree.io/f/mdapagpg`
- Fields sent: Camp Name, Camp Type, Contact Email (_replyto), Location, Description
- IDs added to form fields: `list-name`, `list-type`, `list-email`, `list-location`, `list-description`, `list-submit-btn`
- On success: button hides, toast shows "Camp listing submitted! You'll hear from us within 24 hours."

**Claim Your Camp form** (`submitClaim()` function):
- Endpoint: `https://formspree.io/f/xqegeqgl`
- Fields sent: Camp Name (from `claimTargetCamp`), Your Name, Role, Work Email (_replyto), Phone, Verification
- On success: shows success HTML inside `#claim-form-section`
- Replaced the old fake `submitClaim()` that only showed success UI without sending anything

---

### Supabase session_dates Cleanup
Scanned all 995 camp records and found 73 camps with non-date text in `session_dates` (addresses, URLs, prices, program names, times).

**7 camps updated via Supabase REST API** — URLs removed, leaving "TBD":

| Camp | ID |
|---|---|
| Camp Sealth | 3 |
| Echo Falls Golf Club – Junior Golf Camps | 188 |
| Nike Soccer Camp – Renton / Ron Regis Park (Tacoma Stars) | 204 |
| Snapology STEAM Camps – Issaquah | 509 |
| Snapology STEAM Camps – Kirkland | 510 |
| Snapology STEAM Camps – Redmond | 511 |
| Snapology STEAM Camps – Sammamish | 512 |

All 7 confirmed updated (HTTP 204) and verified by re-fetching from Supabase.

**Remaining:** ~66 more camps have non-date text (program names, prices, addresses, times) — not yet cleaned. These were identified but no action taken yet.

---

## Session Dates Cleanup — Continued (Mar 28, 2026)

Removed addresses, prices, time info, and other non-date text from additional camps:

### Physical Addresses Removed
| Camp | What was removed |
|---|---|
| Camp Killoqua (id:4) | `15207 E Lake Goodwin Rd, Stanwood WA` |
| SGA Ballard (id:43) | `Ballard location: 1415 NW 52nd St, Seattle WA 98107` |
| SGA Columbia City (id:44) | `Columbia City location: 5034 37th Ave South Suite 200` |
| SGA Mill Creek (id:46) | `Mill Creek location: 15311 Main St, Mill Creek WA 98012` |
| SGA Burien (id:47) | `Burien location: 15840 1st Ave S Suite 103` |
| SGA Lake City 28th (id:48) | `Lake City Campus – 28th gym: 12739 28th Ave NE` |
| Premier Golf – Interbay (id:181) | `Located at Interbay Golf Center, 2501 15th Ave W` + phone number |
| Kirkland Parks – Martial Arts (id:365) | `Finn Hill Middle School` from location list |

### Prices Removed
| Camp | What was removed |
|---|---|
| Redmond Tennis Center (id:107) | All pack pricing ($300/$350, $550, etc.) from each program |
| Premier Golf – Bellevue (id:183) | `$140` and `$550` prices |
| Northwest Arts Center (id:91) | All `($xxx)` prices + removed `Fit & Fun Camp ($225)` (no date) |
| Camp Firwood (id:74) | Prices `$665/$689/$499` — reformatted with `\|` separators |
| Camp Lutherwood (id:71) | Prices `$310/$635/$720/$650/$350`, `(FULL)` tags, time info, `application required` |
| St. Thomas School Summer Camps (id:163) | All `($xxx)` prices from all 90 session entries |

### Other Cleanup
| Camp | What was removed |
|---|---|
| Camp Korey (id:17) | Medical category labels (e.g. `— Cardiac, Respiratory & Transplant`) — commas inside were causing split artifacts |
| Camp Killoqua (id:4) | `Financial aid available` |
| Bricks 4 Kidz Seattle (id:131) | `, waitlist` from Valley School entry |
| Bricks 4 Kidz South Sound/Eastside (id:132) | `, 4/8 all` from PenMet entry |
| Seattle Parks Specialized (id:300) | `Ravenna Park` and `Seward Park` from week labels |
| City of Olympia – Fish, Forage, Fire! (id:453) | `Fish, Forage, Fire!` prefix from each entry (commas inside were splitting it) |
| Camp Fire Mountain (id:75) | `, 2026 (Sun 1pm–Sat 10am)` from all week entries |
| Lakeside School Summer Programs (id:150) | Grades, hours, subject lists — kept program names + dates only |
| Village Theatre KIDSTAGE – Issaquah (id:174) | All time info (9am–12pm, etc.) from every session entry |
| Village Theatre KIDSTAGE – Everett (id:1332) | All time info from every session entry |

### Removed Entirely
- City of Olympia – Olywahoo Jr. Music Classes (Jefferson Middle School) (id:447)

---

## SEO Work (Mar 28, 2026)

All changes in `index.html`, pushed to GitHub.

### Meta Tags Added to `<head>`
- **Title**: `popcamps | Washington Summer Camp Directory`
- **Meta description**: "Browse hundreds of summer camps for kids across Seattle, the Eastside, and communities throughout Washington state. Find the right camp for your family on popcamps."
- **Canonical tag**: `<link rel="canonical" href="https://popcamps.one/">`
- **Open Graph tags**: og:title, og:description, og:url, og:type
- **Twitter Card tags**: twitter:card, twitter:title, twitter:description
- **Google Search Console verification tag**: `UpzpVcPfNDCPpKCylyfHxS3nozoHgnAhgIpDpE0A6jo`

### Files Added to Repo
- **sitemap.xml**: Points to `https://popcamps.one/`, weekly changefreq, priority 1.0
- **robots.txt**: Allow all crawlers, points to sitemap
- Sitemap link also added to `<head>`

### Google Search Console
- Property added: `https://popcamps.one/` (URL prefix method)
- Verified via HTML tag method
- Sitemap submitted: `https://popcamps.one/sitemap.xml` — Status: Success, 1 page discovered

### Schema.org Structured Data
Added two JSON-LD blocks before `</body>`:
- **WebSite schema** with SearchAction (tells Google the site has a search box)
- **LocalBusiness schema** with areaServed: Washington state

### Hero Section
- `<h1>` updated to: `Washington Summer Camp Directory`
- Subheadline `<p>` added: "Browse hundreds of summer camps for kids across Seattle, the Eastside, and communities throughout Washington state."

### HTTPS
- Enforce HTTPS checkbox enabled in GitHub Pages Settings — popcamps.one is now fully HTTPS ✅

---

## UI / Feature Changes (Mar 28, 2026)

### My Calendar (formerly My Schedule)
- Renamed "My Schedule" → **"My Calendar"** everywhere: nav, mobile menu, page title, buttons, empty state
- **"Show Full Summer" toggle button**: appears top-right of calendar. Shows all weeks Jun 8 – Sep 7, 2026. Button label flips to "Hide Empty Weeks" when active.
- **Empty week → search**: in full summer view, empty weeks show `+ Find a camp`. Clicking navigates to search page with Monday of that week pre-filled as start date and Friday as end date, then auto-runs search.
- **First child tab highlighted by default**: when logged in, the first child's tab is now active (dark green) on load so it's clear whose calendar is shown.

### Search Results
- Removed **"Best Match" sort dropdown** — it had only one option and looked broken. Removed entirely.

### Footer
- Added site footer (dark green, matches nav):
  > "Listings updated regularly for summer 2026. · © 2026 PopCamps"

---

## Known Issues / Pending Work (as of Mar 28, 2026)

- **og:image**: needs a 1200×630px branded image created in Canva — one line of code to add once ready.
- **Remaining session_dates cleanup**: some camps still have non-date text.
- **Supabase project rename**: still shows as "CampsQuest" — cosmetic only, no functional impact.
- **Google Analytics**: deferred — add once site has real traffic.

---

## Camp Owner Self-Service Portal (Mar 29, 2026)

All code changes in `~/Documents/campquest/index.html`. All Supabase changes made via API or SQL editor.

### Overview
Built a full camp owner portal so owners can log in with a magic link, submit edits to their listing, and upload photos — all of which go into a review queue for the admin (site owner) to approve before anything goes live.

### Supabase Schema Changes

**New columns on `camps` table:**
```sql
ALTER TABLE camps
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS photos text[],
  ADD COLUMN IF NOT EXISTS owner_updated_at timestamptz;
```

**New `camp_owners` table** (links auth users to their camps):
```sql
CREATE TABLE IF NOT EXISTS camp_owners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  camp_id integer NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id, camp_id)
);
ALTER TABLE camp_owners ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own ownership" ON camp_owners
  FOR SELECT USING (auth.uid() = user_id);
```
Note: `camp_id` is a plain `integer NOT NULL` (no FK constraint) because `camps.id` is not a formal primary key.

**New `site_admins` table** (used to identify the admin user without a secret key):
```sql
CREATE TABLE IF NOT EXISTS site_admins (
  user_id uuid PRIMARY KEY
);
-- RLS disabled (publicly readable so publishable key can check it)
INSERT INTO site_admins (user_id) VALUES ('db121d42-e139-4e4d-ab01-ab360c7010ed');
```

**New `camp_edit_requests` table** (staging layer — edits sit here until admin approves):
```sql
CREATE TABLE IF NOT EXISTS camp_edit_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  camp_id integer NOT NULL,
  user_id uuid NOT NULL,
  status text DEFAULT 'pending',
  edits jsonb,
  photos_to_add text[],
  photos_to_remove text[],
  created_at timestamptz DEFAULT now()
);
ALTER TABLE camp_edit_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners can insert edit requests" ON camp_edit_requests
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owners can read own edit requests" ON camp_edit_requests
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admin can read all edit requests" ON camp_edit_requests
  FOR SELECT USING (
    auth.uid() IN (SELECT user_id FROM site_admins)
  );
CREATE POLICY "Admin can update edit requests" ON camp_edit_requests
  FOR UPDATE USING (
    auth.uid() IN (SELECT user_id FROM site_admins)
  );
```

**RLS on camps table** (keep public read, allow admin to update):
```sql
ALTER TABLE camps ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read camps" ON camps FOR SELECT USING (true);
CREATE POLICY "Admin can update camps" ON camps
  FOR UPDATE USING (
    auth.uid() IN (SELECT user_id FROM site_admins)
  );
```

**Supabase Storage bucket:** `camp-photos` (Public: YES)
```sql
CREATE POLICY "Owners can upload to their camp folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'camp-photos');
CREATE POLICY "Public can view camp photos" ON storage.objects
  FOR SELECT USING (bucket_id = 'camp-photos');
CREATE POLICY "Owners can delete their photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'camp-photos');
```

**Supabase Auth:**
- Email provider enabled with Magic Link (passwordless)
- Site URL set to: `https://popcamps.one`
- Redirect URL added: `https://popcamps.one`

### Admin User
- Admin email: (site owner's email)
- Admin user_id: `db121d42-e139-4e4d-ab01-ab360c7010ed`
- Inserted into `site_admins` table

### How the Approval Flow Works
1. Camp owner fills out "Claim Your Camp" form → Formspree emails the admin
2. Admin goes to Supabase → Authentication → Users → "Invite User" → enters owner's email
3. Admin copies the new user's `user_id`, inserts into `camp_owners`: `{ user_id, camp_id }`
4. Owner clicks magic link in email → lands on owner dashboard
5. Owner edits their listing + uploads photos → clicks "Submit for Review →"
6. Edits go into `camp_edit_requests` table as `status: 'pending'`
7. Admin logs in → sees "Review Pending Edits" page → approves or rejects each request
8. On approval: edits merged into `camps` table, `owner_updated_at` set → "Updated" badge appears on card

### New Pages Added to index.html

**`page-owner`** — Camp Owner Dashboard:
- Header: "Camp Owner Dashboard" + camp name + Log Out button
- Yellow notice banner when a review is pending (shows submission date)
- Edit form: Camp Name, Camp Type, Website, City/State, Description (new), Hours, Age Min, Age Max, Session Dates
- Photos section: shows current live photos + pending new photos with "NEW" badge; photos can be marked for removal
- Submit button: "Submit for Review →" (goes to `camp_edit_requests`, NOT directly to `camps`)

**`page-admin`** — Admin Review Dashboard:
- Header: "PopCamps Admin — Review Pending Edits" + Log Out button
- Each pending request shows as a review card:
  - Camp name + submission date
  - Before/After diff table (Current in red, Proposed in green)
  - Photo previews (new photos to add, existing photos marked for removal)
  - Approve (green) and Reject (red) buttons

### New JS Functions Added

| Function | What it does |
|---|---|
| `sendOwnerLoginLink()` | Sends magic link via `signInWithOtp({ shouldCreateUser: false })`; shows error if no account found |
| `checkOwnerSession()` | Checks `site_admins` → admin page; `camp_owners` → owner dashboard; else shows "pending" state |
| `populateOwnerForm(camp)` | Fills edit form with current camp data; checks for existing pending request |
| `renderOwnerPhotos(livePhotos)` | Shows live photos with remove/unmark controls; shows pending new photos |
| `markPhotoForRemoval(i)` / `unmarkPhotoForRemoval(i)` | Toggle pending removal state on existing photos |
| `removePendingPhoto(i)` | Remove a newly uploaded photo from the pending queue |
| `uploadOwnerPhoto(input)` | Uploads to `pending/{campId}/{timestamp}.ext` in Storage; adds URL to `pendingPhotosToAdd[]` |
| `submitOwnerEdits()` | Inserts into `camp_edit_requests` with all edits + photo lists |
| `loadAdminRequests()` | Fetches all pending requests, builds diff tables, renders review cards |
| `approveEditRequest(id, campId, btn)` | Merges edits + photos into `camps`, marks request approved, sets `owner_updated_at` |
| `rejectEditRequest(id, btn)` | Sets request status to `rejected` |
| `ownerLogout()` | Signs out, resets all state variables, returns to portal page |

### Key Design Decisions
- **No service role key**: admin authentication is solved by a `site_admins` table (RLS disabled, publicly readable) — the publishable key can check if a user's ID is in it
- **Edits never go live immediately**: the `camp_edit_requests` table acts as a staging layer
- **Photos staged in `pending/` folder**: uploaded to Storage but not added to `camps.photos` until admin approves
- **Three-tier auth check**: `site_admins` → `camp_owners` → regular user (in both `onAuthStateChange` and `checkExistingSession`)

### "Updated" Badge
Camps with `owner_updated_at` within the last 30 days show a green "Updated" pill badge on their card. Badge logic in `renderCamps()`:
```javascript
c.ownerUpdatedAt && ((new Date()-new Date(c.ownerUpdatedAt))/86400000)<30
  ? '<span class="updated-badge">Updated</span>' : ''
```

### Bugs Fixed During Build
| Bug | Fix |
|---|---|
| `camp_owners` FK on `camps(id)` failed ("no unique constraint") | Changed `camp_id` from FK reference to plain `integer NOT NULL` |
| Magic link redirected to `camps2026.github.io` (404) | Updated Supabase Site URL and Redirect URLs to `https://popcamps.one` |
| Supabase showed "destructive operations" warning on DROP POLICY | Just a confirmation dialog, not an error — clicked "Run this query" to proceed |

### Automated Tests Run (Mar 29, 2026)
All 11 tests passed using Chrome DevTools MCP against the live site (`https://popcamps.one`):

| # | Test | Result |
|---|------|--------|
| 1 | Site loads, camps display | ✅ 471 camps showing |
| 2 | Portal page shows "Camp Owner Login" section | ✅ Email input + Send Login Link button present |
| 3 | Invalid email format validation | ✅ Toast: "Please enter a valid email address." |
| 4 | Non-existent email error message | ✅ Red error: "No owner account found for this email." |
| 5 | Owner dashboard DOM structure | ✅ All 9 form fields + photo grid present |
| 6 | Submit button text | ✅ "Submit for Review →" |
| 7 | Owner dashboard with pending notice | ✅ Yellow banner + edit form render correctly |
| 8 | Admin review page renders | ✅ Diff table + Approve/Reject buttons display correctly |
| 9 | "Updated" badge logic | ✅ Shows for <30 days, hidden for 35+ days |
| 10 | State clears on logout | ✅ All variables reset to null/empty |
| 11 | Claim form success message | ✅ References "1–2 business days" and login link |

---

## Session: Mar 29–30, 2026 — Legal Pages

### Privacy Policy Page
- Helped user answer Termly's Privacy Policy questionnaire (product description, data collected, third-party services, etc.)
- Built a full `page-privacy` page in `index.html` with the complete Privacy Policy content from Termly
- Added "Privacy Policy" link to the footer
- Added a privacy hint below the "Child's Name" field in the Add Child modal: *"You don't need to use your child's real name — a nickname is fine."*
- Added "Delete My Account" feature to the Profile page (clears all local data: children, saved camps, booked camps)

### Terms and Conditions Page
- Helped user answer Termly's Terms and Conditions questionnaire
- Termly's free plan does not allow embedding or copying T&C text
- User captured 16 screenshots of the Termly T&C preview — Claude transcribed all 16 into full page text
- Built `page-terms` page in `index.html` with all 24 sections of the Terms and Conditions
- Added "Terms and Conditions" link to the footer next to "Privacy Policy"
- Pushed to GitHub: commit `275c6bc`

### Footer (after these changes)
```
Listings updated regularly for summer 2026. · © 2026 PopCamps · Privacy Policy · Terms and Conditions
```

---

## Session: Mar 30, 2026 — Legal & Privacy Cleanup

### Photo Upload Removed
- Decided to remove the camp owner photo upload feature due to child consent concerns — no way to verify parents consented to photos of their kids being published
- Removed: photo upload UI from owner dashboard, all photo JS functions (`uploadOwnerPhoto`, `renderOwnerPhotos`, `markPhotoForRemoval`, `unmarkPhotoForRemoval`, `removePendingPhoto`), photo diff from admin review cards, photo merging from `approveEditRequest`
- Database `photos` column and `camp-photos` storage bucket left in place (harmless, no action needed)
- Commit: `c924c48`

### "List Your Camp" Cleanup
- Removed fake social proof line: *"Join 12,400+ camps on PopCamps. Reach thousands of parents actively searching."*
- Commit: `ce1e405`

### Listing Accuracy Disclaimer
- Added a gray disclaimer box at the bottom of every camp detail page: *"Listing information is based on publicly available data and may not reflect current availability, pricing, or scheduling. Always confirm details directly with the camp before registering."*
- Added a second line to the footer in very light text: *"Camp listing details are for informational purposes only. Verify all information directly with the camp."*
- Commit: `4878b61`

### Privacy Law Improvements (WA My Health MY Data, COPPA, CCPA)
- Added sentence to Privacy Policy Section 6 (Minors) clarifying that non-logged-in users' child data stays only in browser localStorage and is never sent to PopCamps servers; logged-in users' data is deleted when they clear their account
- Renamed "Delete My Account" button → "Clear My Data" (more accurate since most users don't have a traditional account)
- Updated confirm dialog and success toast to match new wording
- Commit: `d0171ff`

### Neurodiversity Filter Removed
- Removed Neurodiversity from the camp type filter chips, camp owner edit dropdown, and CSS/JS type definitions
- Commit: `faf8c94`

### Footer (current state)
```
Listings updated regularly for summer 2026. · © 2026 PopCamps · Privacy Policy · Terms and Conditions
Camp listing details are for informational purposes only. Verify all information directly with the camp.
```

---

## Session: Mar 30–31, 2026 — UX, Bug Fixes & Marketing

### My Calendar UX Improvements
- Improved empty state: now explains the calendar is for tracking camps and what "registered" means
- Added toast after adding a camp: "Added to calendar! Remember to register directly with the camp."
- Legend updated: "Registered" → "Registered with camp" + explanation note
- Sidebar: added persistent reminder "Adding a camp here doesn't sign you up..."
- Removed icons from calendar camp blocks (cleaner, more room for text)
- Mobile calendar: Sat/Sun now visible (was Mon–Fri only) — grid updated to 7 columns
- Mobile calendar: camp blocks now stay within their rows (overflow:hidden, max-height, text truncation)

### City Search Autocomplete Fix (Mobile)
- Replaced native HTML `<datalist>` (broken on iOS/Android) with a custom dropdown
- Dropdown appears as you type, shows up to 8 matching cities, works on both touch and mouse
- Cities stored in `_allCities` global variable populated from Supabase data

### Login Bug Fix (Mobile + Desktop)
- **Root cause 1**: No try/catch on login handler — network errors left button stuck at "Logging in..." forever
- **Root cause 2**: `onAuthStateChange` never handled regular parent users — only admins and camp owners
- **Root cause 3**: `checkExistingSession()` only ran if camp loading succeeded
- **Fixes**: Added try/catch to login handler, added regular user handling in `onAuthStateChange` with `if (!currentUser)` guard, added `checkExistingSession()` to catch block of `loadCampsFromSupabase()`

### Page Load Fix
- Page was showing prototype/dummy camp data for 1–2 seconds before real data loaded
- Fixed: replaced `applyFilters()` on page load with `showLoadingState()` — now shows spinner instead

### Open Graph / Social Sharing Fix
- og:title and twitter:title updated: "Seattle & PNW Summer Camp Directory" → "Washington Summer Camp Directory"
- og:description and twitter:description updated to match

### URL Security Audit
- Checked all 994 camp website URLs for suspicious patterns
- Result: completely clean — all HTTPS, no shorteners, no suspicious TLDs, no malformed URLs
- Only note: 52 City of Olympia camps share one generic ActiveCommunities URL (not a security issue)

### Marketing — Facebook
- Created PopCamps Facebook Page: "PopCamps — Washington Summer Camp Directory"
- Wrote tailored posts for Seattle, Eastside, and general WA parent groups
- Strategy: post in groups one or two per day, reply to every comment, message admins if group doesn't allow self-promotion
- Facebook ads discussed — deferred, free organic posting first

### CLAUDE.md Updated
- Fully rewrote CLAUDE.md with current site state, all table columns, camp type colors, how to add/edit camps, how to check users, and planned future work

---

## How We Work Together

### Roles
- **You (site owner)**: Make decisions, approve changes, do manual Supabase steps (SQL, creating users, storage), and test on the live site from your side
- **Claude**: Writes all code, pushes to GitHub, queries/updates the database via REST API, runs automated browser tests, explains every change before making it

### Communication Style
- Claude explains what it's about to do and why before doing it — especially for database changes or anything that affects the live site
- If something requires your action in Supabase or elsewhere, Claude gives you exact copy-paste SQL or step-by-step instructions
- Claude asks for confirmation on risky/destructive actions (deleting records, dropping policies, etc.)
- You don't need to ask Claude to push to GitHub — it does it automatically after every change

### How Changes Get Made
1. You describe what you want (doesn't need to be technical)
2. Claude reads the current code before making any changes
3. Claude explains the plan, then makes the changes in `index.html`
4. Claude pushes to GitHub → GitHub Pages deploys automatically (usually within 1–2 minutes)
5. Claude takes a screenshot using Chrome DevTools MCP to verify it looks right on mobile

### Database Workflow
- Claude can read from and write to Supabase directly via REST API (using the publishable key)
- For operations that require a service role or admin access (creating users, running schema changes), Claude provides SQL to paste into the Supabase SQL Editor
- For schema changes, Claude provides the exact SQL and waits for you to confirm it ran successfully

### Testing Workflow
- Chrome DevTools MCP is connected to your local Chrome instance
- Claude can navigate to the live site, take screenshots, run JavaScript, fill forms, and check element state
- Standard test viewport: 390×844 (iPhone size)
- For UI states that are hard to reach manually (e.g., logged-in owner dashboard), Claude uses `evaluate_script` to force-show them with dummy data

### Single-File Rule
Everything lives in `index.html`. No separate CSS or JS files, no build tools, no npm. All libraries come from CDN links. This keeps the project simple enough to manage without a developer.

### GitHub Push Workflow
- Git remote: `git@github.com:Camps2026/popcamps.git`
- SSH key: `~/.ssh/id_ed25519` (already added to GitHub)
- Claude pushes directly via terminal after every change — you never need to do this manually

---

## How to Start a New Session

Tell Claude:
> "I'm working on PopCamps, a Washington state summer camp directory. Single index.html file, Supabase database, deployed at popcamps.one. See CAMPQUEST_WORK_LOG.md in ~/Documents/campquest/ for full context."

Then share this file or paste the relevant section.

---

## Session: Apr 3–7, 2026 — Auth Fixes, UI Polish, New Camps, Scheduled Agent

### Auth Bug Fixes

#### Problem 1: Calendar Empty on Page Refresh
- **Root cause**: Race condition — `onAuthStateChange` fired (from localStorage) before `loadCampsFromSupabase` finished. `loadUserData` ran against the demo/dummy camp data, not real Supabase camps. Calendar appeared empty on refresh.
- **Fix**: Added two flags: `_campsReady` (set true after Supabase camps finish loading) and `_userDataLoaded` (set true after `loadUserData` runs, prevents double-load). `loadUserData` only runs after both auth session AND real camps are ready.

#### Problem 2: Login Stuck at "Logging in..."
- **Root cause**: Supabase holds an internal auth lock while calling `onAuthStateChange` callbacks. Any `await` inside the callback blocks `signInWithPassword` from ever acquiring the lock — so it hangs forever.
- **Fix**: Made `onAuthStateChange` callback **synchronous** (no awaits). All async DB work moved to a new `_handleAuthSession(userId)` function that is called without await (fire-and-forget from inside the callback).

#### New Function: `_handleAuthSession(userId)`
Runs outside the auth lock. Does:
1. Parallel check: `site_admins` (admin?) + `camp_owners` (owner?) via `Promise.all`
2. If admin → show admin page + load review queue
3. If owner → load owner camp data + show owner dashboard
4. Load `user_profiles` → update nav display name
5. If camps are ready and `loadUserData` hasn't run yet → call `loadUserData(userId)`

#### logOut() reset
- `_userDataLoaded = false` added so the guard resets and `loadUserData` can run again after next login

---

### UI Changes

| Change | Details |
|---|---|
| Icons removed from My Camps panel | Both grouped-by-child and standard panel views: `c.icon + ' ' + c.name` → `c.name` |
| Emoji removed from Add Child modal | Removed icon/emoji field entirely; hardcoded 🧒 emoji saved internally |
| No pre-selected filters after signup | `loadUserData` now ends with `clearFilters()` instead of `applyFilters()` — prevents empty results for new users |
| Mobile camp card banner height | Added `.camp-img{height:80px;}` to `@media(max-width:900px)` — shorter color banner, more camps visible per scroll |

---

### New Camps Added (Apr 3–7, 2026)

| Camp | City | Type | Ages | Sessions | ID |
|---|---|---|---|---|---|
| Cyan Swim Camp | Kirkland, WA | Sports | 5–18 | Summer 2026 (see website) | ~1360s |
| Renton Civic Theatre – Musical Theater (Ages 5–8) | Renton, WA | Arts | 5–8 | Jul 7–11, Aug 4–8 | added |
| Renton Civic Theatre – Musical Theater (Ages 9–13) | Renton, WA | Arts | 9–13 | Jun 23–Jul 3, Jul 28–Aug 7 | added |
| Renton Civic Theatre – Musical Theater (Ages 13–18) | Renton, WA | Arts | 13–18 | Jun 23–Jul 3, Jul 28–Aug 7 | added |
| Renton Civic Theatre – Theater Arts Intensive | Renton, WA | Arts | 14–18 | Jun 16–27 | added |
| Cedar River Montessori Summer Programs | Renton, WA | Academic | 3–12 | Jun 23–Aug 15 | added |
| Kitsap Forest Adventure Camp | Belfair, WA | Outdoor | 6–16 | Jul 13–17, Jul 20–24, Jul 27–31 | added |
| Kitsap Forest Theater Camp | Belfair, WA | Arts | 8–16 | Aug 3–7 | added |
| Mountaineers Olympia – Navigation & Wilderness Skills | Olympia, WA | Outdoor | 10–17 | Jul 13–18 | added |
| Mountaineers Olympia – Rock Climbing | Olympia, WA | Outdoor | 10–17 | Jul 20–25 | added |
| Mountaineers Olympia – Backpacking | Olympia, WA | Outdoor | 12–17 | Aug 3–8 | added |
| Mountaineers Tacoma – Navigation & Wilderness Skills | Tacoma, WA | Outdoor | 10–17 | Jun 22–27 | added |
| Mountaineers Tacoma – Rock Climbing | Tacoma, WA | Outdoor | 10–17 | Jul 7–12 | added |
| Mountaineers Tacoma – Backpacking | Tacoma, WA | Outdoor | 12–17 | Jul 27–Aug 1 | added |
| Flight Feathers Ballet – Session 1 | Woodinville, WA | Dance | 5–18 | Jun 23–27 | added |
| Flight Feathers Ballet – Session 2 | Woodinville, WA | Dance | 5–18 | Jul 7–11 | added |
| Flight Feathers Ballet – Session 3 | Woodinville, WA | Dance | 5–18 | Jul 21–25 | added |
| Bear Creek School – Sports Camps | Redmond, WA | Sports | 5–18 | Jun 15–18, Jun 22–26, Jun 29–Jul 3 | 1370 |
| Bear Creek School – Arts Camps | Redmond, WA | Arts | 5–18 | Jun 15–18, Jun 22–26, Jun 29–Jul 3 | 1371 |
| Bear Creek School – STEM Camps | Redmond, WA | STEM | 5–11 | Jun 15–18, Jun 22–26, Jun 29–Jul 3 | 1372 |

### Camps Updated (Apr 3–7, 2026)
| Camp | Change |
|---|---|
| Seattle Mountaineers – Summer Camps | camp_type fixed; age_max corrected |

---

### Scheduled Agent Created (Apr 7, 2026)

- **Name**: PopCamps Weekly Date Research
- **Trigger ID**: `trig_01XJPpD84baZhPizi591tZ5Z`
- **Schedule**: Every Monday at 8am Pacific (15:00 UTC) — cron `0 15 * * 1`
- **Manage at**: https://claude.ai/code/scheduled/trig_01XJPpD84baZhPizi591tZ5Z

**What it does:**
1. Queries Supabase for all camps where `session_dates` is null or "TBD" AND `website_url` is not null
2. Uses WebFetch to visit each camp's website and look for summer 2026 session dates
3. Writes `CAMP_DATE_UPDATES.md` in the repo root with findings (dates found or reason not found)
4. Commits and pushes to GitHub using a PAT

**GitHub PAT used by agent**: `ghp_*** (stored in scheduled agent config only — not recorded here)`
- Scope: `repo` (write access to `Camps2026/popcamps`)
- Created: Apr 7, 2026
- Expires: Apr 2027

**Purpose**: Each Monday morning, site owner gets a fresh `CAMP_DATE_UPDATES.md` in the GitHub repo showing which camps have published their 2026 dates so the database can be updated.

---

### Facebook Ad Copy (Final)
> "Free Washington state summer camp directory. Search by city, age, and date — then save camps to a calendar organized by child."

---

### Total camps in DB: ~1,372 as of Apr 7, 2026

---

## Session: Apr 10, 2026 — New Camps Added

### Camps Added

| Camp | City | Type | Ages | Sessions | ID |
|---|---|---|---|---|---|
| Paint Away! Kids Summer Art Camp (Ages 6–9) | Redmond, WA | Arts | 6–9 | Jun 22–26, Jul 6–10, Jul 20–24, Aug 3–7, Aug 17–21 | 1373 |
| Paint Away! Kids Summer Art Camp (Ages 9–14) | Redmond, WA | Arts | 9–14 | Jun 29–Jul 3, Jul 13–17, Jul 27–31, Aug 10–14, Aug 24–28 | 1374 |
| Redmond Academy of Theatre Arts – Summer Camps | Redmond, WA | Arts | 3–15 | Jul 6–10 through Aug 24–31 (8 weeks) | 1375 |
| Crossfire Premier Summer Day Camps | Redmond, WA | Sports | 7–13 | Jul 6–9, Jul 27–31, Aug 3–7, Aug 17–21 | 1376 |
| Infinity Farm – Farmer Camp | Issaquah, WA | Outdoor | 2–7 | Jun 29–Aug 13 (Mon–Thu, 7 weeks) | 1377 |
| Issaquah Youth Football – Summer Camp | Issaquah, WA | Sports | 8–14 | Late July – TBD | 1378 |
| Positive Ally Summer Camp – Kirkland | Kirkland, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1379 |
| Positive Ally Summer Camp – Issaquah | Issaquah, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1380 |
| Positive Ally Summer Camp – Seattle | Seattle, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1381 |
| Positive Ally Summer Camp – Bellevue | Bellevue, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1382 |
| Positive Ally Summer Camp – Sammamish | Sammamish, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1383 |
| Positive Ally Summer Camp – Bothell | Bothell, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1384 |
| Positive Ally Summer Camp – Maple Valley | Maple Valley, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1385 |
| Positive Ally Summer Camp – Tacoma | Tacoma, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1386 |
| Positive Ally Summer Camp – Monroe | Monroe, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1387 |
| Positive Ally Summer Camp – Kenmore | Kenmore, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1388 |
| Positive Ally Summer Camp – Redmond | Redmond, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1389 |
| Positive Ally Summer Camp – Lynnwood | Lynnwood, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1390 |
| Positive Ally Summer Camp – Tukwila | Tukwila, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1391 |
| Positive Ally Summer Camp – Snohomish | Snohomish, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1392 |
| Positive Ally Summer Camp – Everett | Everett, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1393 |
| Positive Ally Summer Camp – Snoqualmie | Snoqualmie, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1394 |
| Positive Ally Summer Camp – Renton | Renton, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1395 |
| Positive Ally Summer Camp – Mercer Island | Mercer Island, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1396 |
| Positive Ally Summer Camp – North Bend | North Bend, WA | STEM | 5–12 | Jun 22–Aug 28 (10 weeks) | 1397 |
| Curious Cub Adventures – Issaquah Farm Program | Issaquah, WA | Outdoor | 2–8 | Jun 29–Aug 28 (9 weeks) | 1398 |
| Curious Cub Adventures – Bellevue Farm Program | Bellevue, WA | Outdoor | 2–10 | Jun 29–Aug 28 (9 weeks) | 1399 |
| Rockory Music School – Summer Camps | Kirkland, WA | Music | 8–15 | Jun 15–Aug 28 (9 weeks, skip Jul 27–31) | 1400 |
| NW Film Camp – Creator Camp (Kirkland) | Kirkland, WA | Arts | 8–11 | Jul 6–Aug 28 (8 weeks) | 1401 |
| NW Film Camp – Filmmaker Camp (MoPOP Seattle) | Seattle, WA | Arts | 12–18 | Jun 22–26, Jul 6–10, Jul 20–24 | 1402 |
| NW Film Camp – Filmmaker Camp (West Seattle) | Seattle, WA | Arts | 12–17 | Jul 13–17, Jul 20–24 | 1403 |
| NW Film Camp – Creator Camp (Seattle Phinney) | Seattle, WA | Arts | 8–11 | Jun 22–Aug 21 (9 weeks) | 1404 |
| NW Film Camp – Creator Camp (North Seattle) | Seattle, WA | Arts | 8–11 | Jul 13–Aug 28 (7 weeks) | 1405 |
| NBC Basketball – Junior Day Camp (Kirkland) | Kirkland, WA | Sports | 8–12 | Jun 22–25 | 1406 |
| NBC Basketball – Complete Skills Day Camp (Kirkland) | Kirkland, WA | Sports | 11–14 | Jul 20–23 | 1407 |
| Enchanted Farms – Summer Camp | Duvall, WA | Outdoor | 6–13 | Jun 22–26 | 1408 |
| Kraken Community Iceplex – Kraken Hockey Camp | Seattle, WA | Sports | 7–17 | Jul 6–10 | 1409 |
| Kraken Community Iceplex – Compete & Battle Camp | Seattle, WA | Sports | 7–17 | Jul 13–17 | 1410 |
| Kraken Community Iceplex – Edgework, Speed & Skills | Seattle, WA | Sports | 7–17 | Jul 20–24 | 1411 |
| Kraken Community Iceplex – Goal Scoring Camp | Seattle, WA | Sports | 7–17 | Aug 3–7 | 1412 |
| Kraken Community Iceplex – Elite Shooting & Edgework | Seattle, WA | Sports | 10–18 | Aug 10–14 | 1413 |
| Kraken Community Iceplex – Goalie Camp | Seattle, WA | Sports | 6–18 | Aug 7–9 | 1414 |
| Kraken Community Iceplex – Summer Pond Hockey Clinic | Seattle, WA | Sports | 6–14 | Jul 7–Aug 13 (Tue/Thu) | 1415 |
| Creative Sprouts Summer Camp | Kirkland, WA | Variety | 5–11 | Jun 26–Sep 1 (10 weeks) | 1416 |
| Sur La Table – Kids Great Kids Bake Week (Kirkland) | Kirkland, WA | Cooking | 7–11 | Jun 15–19, Jul 6–10, Aug 17–21 | 1417 |
| Sur La Table – Kids Cook, Bake & Create (Kirkland) | Kirkland, WA | Cooking | 7–11 | Jun 22–26, Jul 13–17, Aug 24–28 | 1418 |
| Sur La Table – Kids World of Flavor (Kirkland) | Kirkland, WA | Cooking | 7–11 | Jun 29–Jul 3, Aug 10–14 | 1419 |
| Sur La Table – Teens Technique & Taste Mastery (Kirkland) | Kirkland, WA | Cooking | 12–17 | Jun 15–19, Jul 6–10, Aug 17–21 | 1420 |
| Sur La Table – Teens The Pastry Showcase (Kirkland) | Kirkland, WA | Cooking | 12–17 | Jun 22–26, Aug 24–28 | 1421 |
| Sur La Table – Teens Culinary World Tour (Kirkland) | Kirkland, WA | Cooking | 12–17 | Jun 29–Jul 3, Aug 10–14 | 1422 |
| Sticky Fingers Cooking – Grand Knight Chess Summer Camp | Bellevue, WA | Cooking | 5–15 | Jul 20–24 | 1423 |
| Orangutan Academy – Summer STEAM & Chess Camps | Seattle, WA | STEM | 5–14 | Jun 22–Aug 28 (10 weeks) | 1424 |

### Camps Updated (Apr 10, 2026)
| Camp | Change |
|---|---|
| Seattle Aquarium Summer Camps (ID 116) | URL updated to specific camp page; hours added (full day 9:30am–4pm, half-day 9:30am–12:45pm); before/after care confirmed Yes |
| Positive Ally (IDs 1379–1397) | Ages updated to 5–12 after initial insert |
| Sur La Table (IDs 1417–1422) | August session dates added after initial insert; URL updated to /in-store-cooking-classes/ |

### Camps Skipped (Apr 10, 2026)
| Camp | Reason |
|---|---|
| Hope Alliance for Kids (Royal Family Kids Camp / Teen Reach) | Exclusively for foster children — not a general-public camp |
| Camp Wingate*Kirkland (campwk.com) | Located in Massachusetts, not Washington |
| Sur La Table – Seattle location | No camps offered at Seattle location |

### Total camps in DB: ~1,424 as of Apr 10, 2026

---

## Session: Apr 15, 2026 — Security Fixes, UI Improvements & New Camps

### Security Fixes (Supabase)

| Fix | What was done |
|---|---|
| `site_admins` RLS | Enabled RLS + added policy so only a logged-in user can see their own row |
| `camp-photos` bucket policy | Removed broad SELECT policy that allowed listing all files (bucket kept for future use) |
| Leaked password protection | Added HaveIBeenPwned check in frontend signup (`obFinish()`) — blocks compromised passwords before account creation. Supabase-side toggle not available on free plan. |

### UI / Feature Improvements

| Feature | What was done |
|---|---|
| Active filter chips | `results-count` heading now shows removable filter chips (×) for every active filter: city, name search, age, dates, camp type, location chips, amenities. No more "X camps in all areas" only. |
| Filter panel end date auto-set | When user picks a start date in the filter panel, end date auto-sets to next day (same as hero search bar already did) |
| Calendar → Search date pre-fill | Clicking a week row on My Calendar now pre-fills both the hero dates AND the filter panel dates (Mon–Fri of that week) |
| Duplicate camp type tag removed | Camp cards were showing the type badge on the banner AND as a tag chip below the location. The redundant chip below location is now hidden when it only repeats the type. |

### Camps Added

| Camp | City | Type | Ages | Sessions | IDs |
|---|---|---|---|---|---|
| Parkour Visions (umbrella) | Seattle | Sports | 4–16 | — | 1648 |
| VillaVenture – Nature Adventure Parkour Camp | Seattle | Sports | 6–14 | Jun 22–Jul 31 (6 weeks) | 1649 |
| VillaVenture – Parkour Explorers Camp (4–7) | Seattle | Sports | 4–7 | Jun 22–Jul 24 (5 weeks) | 1650 |
| VillaVenture – Parkour Explorers Camp (7–10) | Seattle | Sports | 7–10 | Jun 29–Jul 3 | 1651 |
| VillaVenture – Parkour Explorers Camp (10–16) | Seattle | Sports | 10–16 | Jul 13–17 | 1652 |
| Nature-Adventure Parkour Camp | Seattle | Outdoor | 7–12 | 5 sessions Jun–Aug | 1653 |
| Parkour Multiverse | Seattle | Sports | 7–12 | 5 sessions Jun–Aug | 1654 |
| Parkour Multiverse | Shoreline | Sports | 7–12 | Jul 6–10, Aug 24–28 | 1655 |
| Parkour Multiverse | Mercer Island | Sports | 7–12 | Aug 10–14 | 1656 |
| Speedrunners | Seattle | Sports | 9–16 | Jul 6–10 | 1657 |
| Level Up! | Seattle | Sports | 9–16 | Aug 17–21 | 1658 |
| Mathnasium STEM Summer Day Camp | Seattle (West Seattle) | STEM | 5–11 | Jul 13–Aug 23 (7 weeks) | 1659 |
| Destination Science (umbrella) | Bellevue | STEM | 5–11 | — | 1660 |
| Destination Science – Bellevue (BASIS) | Bellevue | STEM | 5–11 | Jul 6–Aug 7 (5 weeks) | 1661 |
| Destination Science – Bellevue (ECS) | Bellevue | STEM | 5–11 | Jul 13–Aug 7 (4 weeks) | 1662 |
| Destination Science – Bellevue (St. Lukes) | Bellevue | STEM | 5–11 | Jul 6–Aug 7 (5 weeks) | 1663 |
| Destination Science – Issaquah (Snoqualmie Springs) | Issaquah | STEM | 5–11 | Jul 6–24 (3 weeks) | 1664 |
| Destination Science – Issaquah Highlands (Blakely Hall) | Issaquah | STEM | 5–11 | Jul 27–Aug 14 (3 weeks) | 1665 |
| Destination Science – Mercer Island | Mercer Island | STEM | 5–11 | Jul 6–31 (4 weeks) | 1666 |
| Destination Science – Bothell | Bothell | STEM | 5–11 | Jul 6–24 (3 weeks) | 1667 |
| Singapore Maths Club (umbrella) | Bellevue | Academic | 5–12 | — | 1668 |
| Singapore Maths Club – Bellevue | Bellevue | Academic | 5–12 | Jul 6–Aug 21 (7 weeks) | 1669 |
| Singapore Maths Club – Bothell | Bothell | Academic | 5–12 | Jul 6–Aug 21 (7 weeks) | 1670 |
| The Bush School – Discovery Day Camp | Mazama | Outdoor | 7–10 | Jul 6–10, Jul 13–17 | 1671 |
| The Bush School – College Essay Writing Retreat | Mazama | Academic | 17 | Jul 26–31 (overnight) | 1672 |
| Mr. G's Tennis Camp | Maple Valley | Sports | 4–15 | Jun 22–25, Jul 6–9, Jul 20–23 | 1673 |
| Tennis Center Sand Point (umbrella) | Seattle | Sports | 5–18 | — | 1674 |
| Tennis Center Sand Point – Ages 10 & Under | Seattle | Sports | 5–10 | 9 weeks Jun 22–Aug 21 | 1675 |
| Tennis Center Sand Point – Ages 11 & Up | Seattle | Sports | 11–18 | 9 weeks Jun 22–Aug 21 | 1676 |
| adidas Tennis Camps (umbrella) | Seattle | Sports | 8–18 | — | 1677 |
| adidas Tennis Camps – Seattle (UW) | Seattle | Sports | 8–18 | Jun 21–25, Jul 5–9, Jul 19–23 (overnight) | 232 (updated) |
| adidas Tennis Camps – Tacoma (UPS) | Tacoma | Sports | 8–18 | Jun 28–Jul 1, Aug 2–5 (overnight) | 1679 |
| adidas Tennis Camps – Bellevue (Bellevue HS) | Bellevue | Sports | 8–18 | Jul 13–16 | 1680 |
| adidas Tennis Camps – Spokane (Ferris HS) | Spokane | Sports | 8–18 | Jul 6–9 | 1681 |
| Chess4Life (umbrella) | Bellevue | Chess | 6–12 | — | 1682 |
| Chess4Life – Bellevue | Bellevue | Chess | 6–12 | 10 weeks Jun 22–Aug 28 | 1683 |
| Chess4Life – Issaquah | Issaquah | Chess | 6–12 | 10 weeks Jun 22–Aug 26 | 1684 |
| Chess4Life – Bothell | Bothell | Chess | 6–12 | 8 weeks Jun 29–Aug 21 | 1685 |
| Central Park Tennis Club Summer Camp (umbrella) | Kirkland | Sports | 6–18 | — | 1686 |
| Central Park Tennis Club – Stars (Ages 6–12) | Kirkland | Sports | 6–12 | 9 weeks Mon–Thu Jun 22–Aug 20 | 1687 |
| Central Park Tennis Club – Champs (Ages 12–18) | Kirkland | Sports | 12–18 | 9 weeks Mon–Thu Jun 22–Aug 20 | 1688 |

### Camps Updated
| Camp | Change |
|---|---|
| Urban Warriors Ninja (ID 1443) | Session dates corrected: Jul 20–24 → Jul 6–10 |
| Destination Science (IDs 1660–1667) | URL updated to destinationscience.org search page; ages updated to 5–11; before/after care set for BASIS, ECS, Mercer Island, Bothell locations |
| adidas Tennis Camps – Seattle (ID 232) | Converted to sub-program under new adidas Tennis Camps umbrella |

### Camps Skipped
| Camp | Reason |
|---|---|
| Redmond Tennis Club | Already in DB as "Redmond Tennis Center Camps" (ID 107) — same URL |
| Agape Tennis Academy | Located in Atlanta, GA — not Washington state |

---

## Nike / US Sports Camps Additions (Apr 2026)

Added a large batch of Nike-branded and US Sports Camps programs. All use provider `subject_tag = "US Sports Camps"` and `website_url = "https://www.ussportscamps.com"`.

### New Camps Added
| Camp | City | Type | Ages | Dates |
|---|---|---|---|---|
| Nike Golf Camp at Mint Valley Golf Course | Longview | Sports | 8–18 | Jul 13–16 |
| Nike Swim Camp at University of Puget Sound | Tacoma | Sports | 8–18 | Jun 22–26 |
| Nike Peak Performance Swim Camp Seattle-Tacoma | Tacoma | Sports | 12–18 | Jun 28–Jul 2 |
| Xcelerate Nike Boys Lacrosse Camp at UW | Seattle | Sports | 8–18 | Jul 6–9 |
| Xcelerate Nike Boys Lacrosse Camp at PLU | Tacoma | Sports | 8–18 | Jun 15–18 |
| Xcelerate Nike Girls Lacrosse Camp at PLU | Tacoma | Sports | 8–18 | Jun 22–25 |
| Nike Softball Camp at Marymoor Park | Redmond | Sports | 8–18 | Jun 22–25 |
| Nike Softball Camp at University of Puget Sound | Tacoma | Sports | 8–18 | Jun 15–18 |
| James Finley Volleyball Camp at UW | Seattle | Sports | 10–18 | Jun 22–26 |
| Nike Volleyball Camp at Fieldhouse USA Auburn | Auburn | Sports | 8–18 | Jun 22–26 |
| NBC Volleyball Camp at Auburn Adventist Academy | Auburn | Sports | 8–18 | Jul 13–17 |
| NBC Volleyball Camp at University of Puget Sound | Tacoma | Sports | 8–18 | Jun 15–19 |
| Nike Volleyball Camp at Anacortes High School | Anacortes | Sports | 8–18 | Jun 22–26 |
| NBC Volleyball Camp at Puget Sound Adventist Academy | Spokane | Sports | 8–18 | Jun 22–26 |
| Nike Volleyball Camp at Bellingham High School | Bellingham | Sports | 8–18 | Jun 15–19 |
| Nike Cross Country Camp at University of Puget Sound | Tacoma | Sports | 10–18 | Jun 15–20 (overnight) |
| Nike Flag Football Camp in Central Park – Issaquah | Issaquah | Sports | 7–14 | Jul 14–17 |

---

## Signup Conversion Improvements (Apr 2026)

Changes made to `index.html` to increase parent account signups.

### Signup Form Simplification
- Removed zip code field from the signup form entirely (earlier session)
- Removed first name and last name fields from the signup form (Apr 19, 2026)
- Signup now requires only **email + password** — minimum possible friction
- `user_profiles` DB insert no longer saves `full_name` or `zip` — only `id`
- `currentUser` object no longer stores name or zip
- Welcome toast changed from "Welcome to PopCamps, [name]!" → "Welcome to PopCamps!"
- Email input is now auto-focused when signup modal opens (was first name field)

### Improved Value Prop
- New subtitle in signup modal: *"Add camps to a color-coded calendar for each child — plan your whole summer in one place."*
- Context-aware subtitle when triggered from "Add to Calendar" button (`ctx === 'calendar'`): *"Sign up to add this camp to your calendar and track your whole summer."*
- `goToSignUp(onSuccess, ctx)` — now accepts optional context string
- `requireAccount(callback, ctx)` — passes ctx through to goToSignUp
- Both "Add to My Calendar" button handlers pass `'calendar'` as ctx

### Inline Signup Nudge in Search Results
- When user is not logged in and results contain 6+ camps (desktop) or 4+ camps (mobile), a nudge banner is injected into the results grid after the 6th card (desktop) / 4th card (mobile)
- Uses `grid-column: 1/-1` to span full width
- Banner reads: *"📅 Planning your summer? Sign up free to save camps to a calendar organized by child."* + "Sign Up Free →" button
- Only inserted once (checks for existing `#signup-nudge`)
- Inserted after 6th card on desktop to avoid blank grid gaps in 3-column layout

---

## Bug Fix: Saved Camps Not Refreshing on Calendar Page (Apr 2026)

**Problem:** When a user clicked the heart icon to save a camp, then went to the calendar page and opened "Saved Camps" panel, the newly saved camp didn't appear until they closed and reopened the panel.

**Cause:** `toggleSave()` updated the in-memory `savedCamps` set but never called `renderFavorites()` to refresh the UI.

**Fix:** Added check at end of `toggleSave()` — if the `#sched-favorites` panel is currently visible, call `renderFavorites()` immediately after toggling.

```js
var favEl = document.getElementById('sched-favorites');
if (favEl && favEl.style.display !== 'none') renderFavorites();
```

---

## New Camp Additions – Arts & Activity Camps (Apr 2026)

### Arts Camps
| Camp | City | Type | Ages | Dates |
|---|---|---|---|---|
| American Academy of Fine Arts (umbrella) | Bellevue | Arts | 5–18 | — |
| American Academy of Fine Arts – Bellevue | Bellevue | Arts | 5–18 | Jun 23–27, Jun 30–Jul 3, Jul 7–11, Jul 14–18, Jul 21–25, Jul 28–Aug 1, Aug 4–8, Aug 11–15 |
| American Academy of Fine Arts – Kirkland | Kirkland | Arts | 5–18 | Jun 23–27, Jun 30–Jul 3, Jul 7–11, Jul 14–18, Jul 21–25, Jul 28–Aug 1, Aug 4–8, Aug 11–15 |
| East Shore Art & Community Summer Camps | Kirkland | Arts | 4–17 | Jun 23–27, Jun 30–Jul 3, Jul 7–11, Jul 14–18, Jul 21–25, Jul 28–Aug 1 |
| Art Camp at Crossroads Studio | Bellevue | Arts | 5–18 | Jun 22–26, Jun 29–Jul 3, Jul 6–10, Jul 13–17, Jul 20–24, Jul 27–31, Aug 3–7, Aug 10–14 |
| Anna's Art Lab Summer Camp | Kirkland | Arts | 4–18 | Jun 15–Aug 29 (flexible scheduling — book individual days) |

**Note on Anna's Art Lab:** Camp has no fixed weekly sessions — parents buy a pass and book individual days. `session_dates` set to span full summer so it appears in all date-range searches.

### Steamoji STEM Camps – 44 camps added across 6 WA locations
All Steamoji camps: `camp_type = "STEM"`, `age_min = 5`, `age_max = 14`, `subject_tag = "Steamoji"`, `website_url = "https://www.steamoji.com"`, `before_after_care = true`.

**Locations added:**
- Kirkland (Kirkland Performance Center area) — 8 programs
- Bothell — 8 programs
- Redmond — 6 programs
- Bellevue — 8 programs
- Lynnwood — 7 programs
- Klahanie/Issaquah — 7 programs

**Note:** Initial batch added with `age_max = 18`, then corrected to `age_max = 14` in a follow-up bulk update.

---

## Provider Tagging – subject_tag Field (Apr 2026)

**Purpose:** Repurposed the existing unused `subject_tag` column to store the camp provider/organization name. This has zero effect on the website frontend (the column is not used by any filter or display logic). The goal is to make 2027 updates fast — next year we can query `WHERE subject_tag = 'Pedalheads'` and batch-check all Pedalheads URLs at once.

**No schema changes needed** — column already existed in the `camps` table.

### How it was done
Used Supabase REST API `PATCH` calls filtered by `website_url=ilike.*domain*` to tag all camps from a given provider in a single request.

### Providers tagged (Batch 1 — Apr 2026)
Pedalheads, Steamoji, City of Olympia, Camp Invention, Seattle Parks & Recreation, Camp Fire Samish, Kirkland Parks & Recreation, Issaquah Parks & Recreation, Seattle Mariners, Play-Well TEKnologies, Edgeworks Climbing, Arena Sports, Seattle Gymnastics Academy, Seattle Bouldering Project, IslandWood, PGA Junior Golf, Code Ninjas, Snapology, Camp Galileo, NxtGen Baseball

### Providers tagged (Batch 2 — Apr 2026)
US Sports Camps (Nike / NBC / Xcelerate / Peak Performance / James Finley), Sunset Lake, Redmond Art Works, Boy Scouts, Nature Vision, The Mountaineers, Wilderness Awareness School, City of Issaquah, YMCA, Seattle Girls School, Washington Rush, Camp Ghormley, Renton Civic Theatre, Premier Golf, Samena, Girl Scouts, Camp Jonah, Village Theatre KIDSTAGE, Revolution Soccer, Lavner Camps, Brains & Motion, Heartwood Nature Programs, Camp Fire Seattle, School of Rock, iD Tech, Boy Scouts Seattle, CYO Camps, KidsQuest Museum, Bellevue Parks & Recreation, Kaleidoscope Rock Academy, Seattle ReCreative, Bricks 4 Kidz, Wise Camps, Seattle Shaolin Kungfu, Avid4 Adventure, ARC School of Ballet, Kitsap Forest Theater

### Providers tagged (Batch 3 — Apr 19, 2026)
~170 additional providers including: American Academy of Fine Arts, Alki Adventure Camp, All That Dance, Alpha Martial Arts, American Dance Institute, Anna's Art Lab, Attuned Music, Audubon Society, Baila District, Pacific Northwest Ballet, Bellevue Children's Academy, Broadway Bound, Bellevue Youth Symphony, Combat Arts Academy, Camp Burton, Camp Fire, Camp Firwood, Camp Gallagher, Camp Gilead, Horse Country Farm Camps, Camp Indianola, Camp Kalsman, Camp Killoqua, Camp Koinonia, Camp Korey, Camp Lutherwood, Camp Solomon Schechter, Capitol Debate, Cedar River Montessori, Challenge Island, Challenger Sports, Climb the Mountain, Cougar Mountain Zoo, Creative Dance Center, Creative Sprouts, Crista Camps, Crossfire Premier Soccer, Curious Cub Adventures, Center for Wooden Boats, Cyan Swim, Cascade Youth Symphony, Dance Fremont, DASSdance, Deerfield Farm, Destination Science, Eastside Dance, Eastside Dream Elite, Eastside String Academy, Echo Falls Golf, Ekone Summer Camp, Emerald City Dance, Emerald City Karate, Enchanted Farms, Enso Center, eXit SPACE Dance, French American School, City of Fife Parks, Flight Feathers Ballet, Camp Four Winds, FrogLegs Cooking Camp, Full Moon Rising Farm, Gage Academy of Art, YMCA Camp Bishop, Grand Knight Chess, Happy Time Studio, Holy Names Academy, Bear Creek School, Camp Huston, Hidden Valley Camp, Imagine Children's Museum, IncrediCamps, Infinity Farm, Inspire Academy of Dance, Island Time Kids, Issaquah Dance Theatre, Issaquah Youth Football, Jam Academy, Jung Do Taekwondo, Karen Iglitzin Music, KEEN Youth Camps, Kenmore Community Rowing, Kids Carpentry Seattle, King County Parks, Kong Academy Parkour, Kraken Community Iceplex, Lakeside School, Lake Stevens Soccer, Lazy F Camp, Mathnasium, City of Mercer Island, Meter Music School, MMPA, MoPOP, Moss Bay, Mr. G's Tennis Camp, Museum of Flight, WSU Music, Music Northwest, Music Works NW, Maple Valley Youth Symphony, My World Mandarin, NBC Basketball, Northwest School, Northwest University, Camp Nor'wester, Northwest Boychoir, NW Film Camp, Open Window School, Orangutan Academy, Overtime Athletics, Pacific Science Center, Paint Away!, VillaVenture Parkour, PCC Markets, TGA Tennis & Golf, Pacific Northwest Ballet School, PopRox Dance, Chess4Life, Pacific Reign Gymnastics, Positive Ally, Precision Performing Arts, Premiere Dance Center, Premier Martial Arts, PRO Club Bellevue, Quest Northwest, Rain City Fencing, Rain City Rock Camp, Redmond Academy of Theatre Arts, Redmond Ridge Golf, Redmond Tennis Club, Rockory Music School, Seattle Area German American School, Sail Sand Point, Salle Auriol Fencing, SAMBICA, Sammamish Rowing, Seattle Children's Theatre, Seattle Prep, Mad Science, Seattle Amistad School, Seattle Aquarium, Seattle Children's Museum, Seattle Drum School, Seattle Girls' Choir, Seattle Humane, Seattle JazzED, Seattle Children's PlayGarden, Seattle Rhythmic Gymnastics, Seattle Public Schools, Seattle's Performers, Seattle Tennis Club, Seattle Waldorf School, Segno Music, Shoreline Parks, Singapore Maths Club, Stroum Jewish Community Center, Sound FC Soccer, Sponge Language School, Steve & Kate's Camp, STG Presents, Sticky Fingers Cooking, Studio East, Summer String Academy, Sur La Table, Suzuki Institute, Seattle Youth Symphony, adidas Tennis Camps, Tennis Center Sand Point, Tenzan Aikido, The Little Gym, The Rhapsody Project, The Salish Sea School, Villa Academy, TOPs Kirkland, TRUE MARTIAL ARTS, TYSA Music, Urban Warriors Ninja, Warm Beach Camp, Washington Gymnastics Camps, West Seattle Performing Arts, Whatcom Family YMCA, Wherland Suzuki Studio, Wildwood Ranch, Wing Luke Museum, Woodinville Sports Club, YMCA Camp Casey, YMCA Inland NW, YMCA Pierce County, Youth Tech, Youth Theatre Northwest, Woodland Park Zoo, AL Studio Art, The Ridge Summer Camp, Black Diamond Camp, AoPS Academy, Bellevue Badminton Club, Redmond Parks & Recreation, US Baseball Academy, Overlake School, Camp Spalding, Kirkland Arts Center, Cedar Springs Camp, Snohomish Valley Golf, Central Park Tennis Club, St. Thomas School, The Bush School, Edmonds School District

**Final result: 0 untagged camps out of ~1,464 total.** All camps have a provider tag.

### Total camps in DB: ~1,464 as of Apr 15, 2026

---

## New Camp Additions – Apr 20, 2026

### Camps Added

| Camp | City | Type | IDs | Notes |
|---|---|---|---|---|
| WSS Chamber Music and Art Camp | Redmond | Music | 1797 | Wherland Suzuki Studio; full day Aug 10–14; Book 4+; no age filter |
| WSS Summer Suzuki Music & Art Camp | Redmond | Music | 1798 | Wherland Suzuki Studio; half day Aug 17–21; ages 5–12 |
| Youth Theatre Northwest (umbrella) | Mercer Island | Arts | 1799 | Deleted old ID 81 (standard entry with all sessions in one text field) |
| Youth Theatre Northwest sub-programs (34) | Mercer Island | Arts | 1800–1833 | Individual named sessions Jun 22–Aug 21 |
| Youth Theatre Northwest audition-based (3) | Mercer Island | Arts | 1834–1836 | Legally Blonde Jr, Fantastic Mr. Fox, Summer of Horror Film Shoot |
| Dandylyon Drama (umbrella) | Shoreline | Arts | 1837 | Outdoor drama camps |
| Dandylyon Drama: Storytellers Camp | Shoreline | Arts | 1838 | Ages 4–6; half day; Jul 6–31 |
| Dandylyon Drama: Playmakers Camp | Shoreline | Arts | 1839 | Ages 7–10; full day; Jul 6–31 |
| Dandylyon Drama: Advanced Theatre Camp | Shoreline | Arts | 1840 | Ages 11–15; full day; Aug 3–14 |
| Russian School of Mathematics (Redmond) | Redmond | Academic | 1841 | Umbrella only; url: mathschool.com/locations/redmond/schedule |
| Russian School of Mathematics (Bellevue) | Bellevue | Academic | 1847 | Umbrella only; url: mathschool.com/locations/bellevue/schedule |
| Russian School of Mathematics (Factoria) | Factoria | Academic | 1853 | Umbrella only; url: mathschool.com/locations/factoria/schedule |
| St. Thomas School Summer Camps (umbrella) | Medina | Variety | 1859 | Deleted old ID 163; ages 3–14; Jun 22–Jul 31 |
| STS: Sports & Outdoor Camps | Medina | Sports | 1860 | Basketball, Soccer, Running, Hiking |
| STS: STEM, Coding & Robotics Camps | Medina | STEM | 1861 | DigiPen, Robotics, Engineering, Python, Science exploration |
| STS: Arts & Crafts Camps | Medina | Arts | 1862 | Art, Fired Arts, Fiber, Color Splash, Concept Art |
| STS: Chess Camps | Medina | Chess | 1863 | Jul 13–31; Beg/Intermediate/Cross-Training |
| STS: Cooking Camps | Medina | Cooking | 1864 | French Baking, Little Chefs, Cooking Camp |
| STS: Theater & Music Camps | Medina | Arts | 1865 | Music Theatre Experience, Karaoke Camp |

### Deletions
- ID 81: Old Youth Theatre Northwest standard entry (replaced by umbrella + sub-programs)
- ID 163: Old St. Thomas School standard entry (replaced by umbrella + sub-programs)
- IDs 1842–1846: RSM Redmond sub-programs (kept umbrella only — user preferred single card)
- IDs 1848–1852: RSM Bellevue sub-programs (kept umbrella only)
- IDs 1854–1858: RSM Factoria sub-programs (kept umbrella only)

### DB Total: ~1,483 camps as of Apr 20, 2026

---

## UI Improvement – Apr 29, 2026

### Camp Detail Page: Reduced Color Banner Height on Mobile

**What changed:** The colored banner at the top of camp detail pages (the section showing the camp type badge and decorative icon) was reduced in height on mobile from 160px to 90px.

**Why:** The banner contained no useful information — just a decorative background icon and the camp type badge — but took up a lot of vertical space before parents could see the actual camp details (name, location, ages, hours, dates).

**How:** Added one CSS rule in the mobile media query block:
```css
.detail-banner { height: 90px; }
```

**What stayed the same:**
- Camp type badge — still fully visible (pinned to bottom of banner)
- Save/heart button — still visible (pinned to top-right corner)
- All camp info below the banner — unaffected
- Desktop layout — unaffected (override is mobile-only)

**Commit:** `406cb65` — pushed to GitHub Apr 29, 2026

---

## Broken Link Audit – Aug 12, 2026

Checked 501 unique camp website URLs; 83 had issues (13 real 404s, 3 unreachable, the rest were sites blocking automated checks). Full report: `BROKEN_LINK_AUDIT.md`.

**Commit:** `09228f0`

---

## 2027 Coming-Soon Banner – Sep 25, 2026

Added a yellow "2027 Summer Camps coming soon" pill above the homepage heading.

**Commit:** `93dcb53`

---

## Phase 0: Stabilize – Nov 24, 2026

- **Supabase paused and restored.** The free project paused from inactivity; it was restored and responds normally.
- **Full camps backup:** all 1,527 rows saved to `~/Documents/popcamps-backups/2026-11-24/camps.json` (outside the repo).
- **Other tables exported as CSV** to the same backup folder; empty tables skipped.
- **Row-level security confirmed ON** for all 8 tables.
- **Old Airtable token deleted.** It was visible in this public repo's history (commits `0f13227`, `6d41400`); it's harmless now.
- **2026 dates checked:** still in the database (~1,459 camps). The Sep 15 "clear dates" scheduled task didn't change anything.
- **Scheduled tasks for Sep 15 and Nov 1 switched off by P.**
- **Keep-alive workflow added:** `.github/workflows/keep-alive.yml` reads one camp every 3 days and emails P if Supabase doesn't answer. Commit `7effc7d`.
- **2027 text updates** (commit `a7669d0`):
  - Banner: "2027 Summer Camps coming soon" → "2027 camp dates being added now"
  - Empty 2027 searches now say: "Most camps haven't posted 2027 dates yet. We're adding them as they're announced. Search without dates to browse all camps."
  - Footer: "Listings updated regularly for summer 2026." → "Listings updated regularly. 2027 dates added as camps announce them."
- **CLAUDE.md updated:** new approval rules, auto-push explained as off, current database facts, 2027 plan.

---

## Google Analytics Events + Privacy Policy Update – Nov 24, 2026

**What changed:**
- Added a `track()` helper next to the Google tag; every event goes through it.
- New events: `search` (city from our list only, or "(any)"/"(other)"; age; whether dates were used), `save_camp`, `add_to_calendar`, `visit_camp_website` (detail, umbrella and sub-program buttons), `sign_up`, `list_your_camp`, `claim_your_camp`. Camp events include the camp's database ID. No names, emails or children's details are sent.
- Privacy Policy: new "Analytics and cookies" paragraph with Google's opt-out add-on link, Google Analytics added to the service-provider list, "Last updated" set to November 24, 2026.

**Tested:** all 7 events confirmed at 390×844 on the live site by checking the Google Analytics network requests. Test sign-ups and form submissions were faked in the test browser, so no real data was created.

**Commit:** `14311fa`

---

## Database Cleanup + 2027 Tables – Nov 24, 2026

All SQL was rehearsed first on a throwaway local copy of the backup (every check passed), then run in the Supabase SQL Editor with P's approval at each step. Full results: `~/Documents/popcamps-backups/2026-11-24/RUN-LOG.md`. SQL files: `~/Documents/popcamps-backups/2026-11-24/sql/`.

**Backups first:** camps.json (all 1,527 rows), plus CSV exports of camps, site_admins, user_profiles, user_children and user_schedules.

**Duplicates removed (d0–d2):**
- 407 rows were exact copies of another row (identical in every column except id): 406 sub-programs (mostly Pedalheads locations repeated 7–21 times, plus Camp Kirby and Sunset Lake) and 1 standard camp (STG AileyCamp). The lowest id in each of the 37 groups was kept.
- No saved camps, calendar entries, owner links or edit requests pointed at a copy; 0 broken links before or after.
- The 21 groups (65 rows) that share a name but have different details were left untouched (fingerprint unchanged).
- camps: 1,527 → 1,120 rows. The Seattle Pedalheads umbrella went from 166 listed programs to 16.

**Hidden programs fixed (d3):**
- Pedalheads – Lakewood Park (Seward Park), id 893: its parent name contained a line break, so it matched no umbrella. Now linked to "Pedalheads Bike Camp – Seattle".
- Nike Soccer Camp at Seattle University – All Skills (1697) and – Elite (1698): their parent umbrella didn't exist. Now standard camps with their own cards.
- Result: 928 standard, 152 sub-programs, 40 umbrellas; the site shows 968 cards.

**New tables for 2027 (00–03):**
- 01 first failed safely (nothing created) because camps' primary key is (camp_name, id). New file 01a added the rule `camps_id_key UNIQUE (id)` without changing data or the existing key; 01 then succeeded.
- `camp_seasons` (one row per camp per year) and `camp_sessions` (one row per session, real dates). Security: anyone can read; only admins can add or change; nobody can delete through the website key.
- 1,084 rows added for 2027, all `not_posted` (928 standard + 152 sub-programs + 4 umbrellas without sub-programs). camp_sessions is empty.
- The camps fingerprint was identical before and after (00 vs 03), so creating the tables changed no camp data.

**Not done yet:** the site still reads 2026 `session_dates`; the new tables are not used by the site.

---

## Session 19: "2027 dates posted" filter – Dec 9, 2026

Branch `build1-session19-dates-filter` (from `build1-session18-menu-wording`). Merged into main in 78ac2ee and pushed.

- **The switch:** a new "2027 dates posted" switch in the Filters panel, right after Dates, with the helper line "Only show camps that have announced 2027 dates". It's off by default. It looks the same in the phone sheet and the desktop side panel: grey when off, deep green when on, and at least 44px tall. Screen readers hear it as an on/off switch.
- **Switch off:** search works exactly as before.
- **Switch on:** only camps whose 2027 season is partial or confirmed with at least one session (an umbrella counts through its programs). With a date range, only camps with a 2027 session on those days; the old 2026 listing text never counts. The "Camps that haven't posted 2027 dates yet" section is hidden.
- **Other filters:** city, age, type and options keep their usual rules. Age still uses the camp's overall 2027 age range (per-session age matching is planned for after launch).
- **Count and chips:** the count line reads "N camps · with 2027 dates posted", and a removable "2027 dates posted" chip appears (counted in the Filters badge). Clear all turns the switch off. If nothing matches, the page says "No camps with 2027 dates posted match your search yet." with a "Show all camps" button that turns the switch off.
- **Tests:** new `tests-site/session19-dates-filter.test.mjs` (9 tests) plus helpers in `page.mjs`; no existing test changed. Full suite: 375 pass, 0 fail. Checked at 390×844 and 1280 wide.
- No database change. No new analytics event.

---

## Session 20: calendar and "add a camp" clean-up – Dec 9, 2026

Branch `build1-session20-calendar-cleanup` (from `build1-session19-dates-filter`). Merged into main in 78ac2ee and pushed.

- **Summer = 13 weeks:** `SUMMER_FIRST` moved from Jun 14 to Jun 7, 2027 (`SUMMER_LAST` stays Aug 30). One constant, so the calendar rows, the "x of 13 weeks planned" count, the summary bar and the bars on camp cards and pages all match.
- **Calendar weeks:** every summer week is its own row, plus any other week with a camp. An empty week gets its own dotted box with "Find camps" for that week ("Open for everyone" in All kids; "Nothing yet for [child]" kept). The collapsed "N open weeks" box, its arrow and the "before/after most camps" notes are removed (`toggleGap`, `openGaps`).
- **Entry pop-up:** Save moved up as the only filled button. Under it, "View camp page" and "Remove from calendar" (red words) as white outlined buttons, then a small quiet "Add to Google / Apple Calendar" button. No underlined links.
- **Add-camp sheet:** the "Have you already registered…?" question is now heading-sized (17px, bold, dark ink). The button "Not yet, I'll update it later" is renamed "Not yet, I'll register later". The "Which dates" label is unchanged.
- **Tests:** new `tests-site/session20-calendar.test.mjs` (9 tests). Changed, because the behaviour changed: `redesign` (13-week summer bar, "1 of 13 weeks planned", every week a row instead of collapsing) and `flow` #11 (full summer 13 weeks, Jun 7 to Aug 30; FLOW_CONTRACT.md line updated). `page.mjs`: `showFullSummer` has nothing left to open; `findCampInGap` now means "Find camps" in the i-th empty week (so `session16` needed no change); new week, sheet and button readers.
- **Results:** full suite 384 pass, 0 fail. Old database rule (`SCHEDULES_UNIQUE=old`): 380 pass, 0 fail, 4 skipped by design. Checked at 390×844 and 1280 wide.
- No database change.

---

## Session 21: Overlap label on calendar cards – Dec 9, 2026

Branch `build1-session21-overlap-label` (from `build1-session20-calendar-cleanup`). Merged into main in 78ac2ee and pushed.

- **The problem:** in one child's view, "Overlap" was added after the badge in the card's top row, so on a phone the badge was pushed into the middle and "Overlap" sat at the far right.
- **The fix:** "Overlap" (same icon, words and colour) now sits in the empty top-left slot, and the registered badge stays top right. All kids is unchanged. An invisible `data-test="entry-overlap"` was added to both overlap marks for the tests. No CSS change, no database change.
- **Tests:** new `tests-site/session21-overlap.test.mjs` (5 tests) plus a `cardTops` reader in `page.mjs`. No existing test changed. Full suite: 389 pass, 0 fail. Old database rule: 385 pass, 0 fail, 4 skipped by design. Checked at 390×844 and 1280 wide, in one child's view and All kids, with two overlapping camps. FLOW_CONTRACT.md has a Session 21 section.

---

## Session 22: page addresses (refresh, Back and shared links) – Dec 10, 2026

Branch `build1-session22-page-addresses` (from `build1-session21-overlap-label`). Merged into main in 78ac2ee and pushed.

- **The problem:** the site is one page and the address stayed `popcamps.one/` on every screen, so refresh went home, the phone's Back left the site and a camp couldn't be shared.
- **Addresses:**
  - Home has no "#".
  - Results: `#search?city=…&age=…&from=…&to=…&type=…&loc=…&near=1&name=…&posted=1&care=1&meals=1&overnight=1&new=1`, with only the filters in use.
  - `#camp-<id>` (the database id) for a camp, a provider page or a program; `#contact-<id>` for a camp's contact page.
  - `#calendar`, `#saved`, `#family`; `#owners`, `#owners-add`, `#owners-change`, `#owners-change-<id>`.
  - `#terms`, `#privacy` and `#admin-login` work as before; `#admin` / `#owner` show only after sign-in, as before.
  - No child, name or email ever goes in an address.
- **Refresh** stays on the same screen. Results come back with the same filters, the same number of "Show more" pages loaded and the same scroll.
- **Back / Forward** step through the screens visited inside PopCamps. A filter change rewrites the address without adding a Back step. The arrows on the camp, provider, results, contact and owner pages act as Back when they lead to the previous step, so they always agree. Privacy/Terms' arrow goes to the previous PopCamps screen, or home when opened from a link.
- **Pop-ups:** Back closes the top open window first, on phones and computers. That covers sheets and windows, the date sheet before the add sheet, the phone's Filters and menu, and the photo viewer. A window closed with ✕ or a tap outside leaves no extra step. A window that opens by itself at load (e.g. the log-in window from a link) adds a Back step only after the visitor has tapped something, because Chrome skips steps a page adds before that.
- **First load from a link:** camp and results links wait for the camps, showing "Loading camps…" meanwhile. A removed camp (e.g. 192, 252) shows "This camp isn't listed anymore" with "Search camps".
- **Sign-in screens:** `#calendar`, `#saved` and `#family` opened signed out from a link, refresh or Back show the usual log-in window, then that screen. A menu tap stays as before, with no window.
- **Sign-in links:** Supabase addresses (`#access_token=…`, `error=…`) are left alone, and magic-link and password-reset redirects are unchanged. A search opened from its address keeps its filters when the account then loads.
- **Analytics:** events unchanged. Back, Forward, refresh and links send no "search", and the site sends no page view. **To check in GA4 after going live:** Admin → Data streams → Enhanced measurement → Page views → "Page changes based on browser history events". If it's on, moving between screens (Back too) counts as page views; P can switch it off to keep today's counting.
- **SEO:** canonical, sitemap and robots unchanged.
- **Code:** one "PAGE ADDRESSES" block in the script (`currentHash`, `searchQuery` / `setSearchFromQuery`, `routeSoon` / `routeSettle`, `applyRoute`, `signInGate`, popstate). Screen changes call `routeSoon()`. A new hidden page `page-missing`. `history.scrollRestoration = 'manual'`. No database change.
- **Tests:** new `tests-site/session22-addresses.test.mjs` (17 tests; 16 of them fail on the Session 21 page, as they should).
  - `page.mjs`: `reload()` now opens the site's own address again (a visitor coming back, as its comment says), because a real refresh now keeps the screen and 28 tests waited for the home page after it. `goHome()` scrolls to the top of home afterwards, because the results arrow is now Back (3 hero-motion tests). New address, refresh, Back/Forward and analytics helpers.
  - No test file changed.
  - Full suite: 406 pass, 0 fail. Old database rule: 402 pass, 0 fail, 4 skipped by design.
  - Checked refresh, Back and a pasted link on each main screen at 390×844 and 1280×800, with screenshots.
- **Not tested with data:** the contact page address (`#contact-<id>`), because the sample has no contact-registration camp. It uses the same code path as camp links.

## Session 23: usability-test fixes (Dec 11, 2026 test) – Dec 11, 2026
Branch `build1-session23-usability-fixes` (from `main`). Merged into main in cb9ecc3 and pushed. No database change.

- **1. Rejected edits:** the owner dashboard now shows a red-tinted banner when the owner's latest `camp_edit_requests` row for the camp is `rejected`: "Your last changes were not published. Your live listing is unchanged. Email hello@popcamps.one if you have questions." It goes away as soon as they send a new edit ("under review" shows instead). No email is sent. Code: `populateOwnerForm` (one extra read of the latest request), `submitOwnerEdits`, `#owner-rejected-notice`.
- **2. Reject asks first:** P's "Reject" opens "Reject these changes? The owner will see that they were not published." with "Reject changes" (red) and "Cancel". Approve & publish unchanged. Code: `askRejectEditRequest`.
- **3. Age check when adding to the calendar:** the usual child is still preselected (the active child, else the first; never nobody, per P). When the chosen child's age is outside the camp's ages, or the chosen session's own ages, a short line shows above the button: "Sam is 15; this camp is for ages 4–12. You can still add them." ("this session" when a session's ages decide). Adding still works. Same age rule as the search's age filter. No ages listed, or no age for the child: no warning. Code: `drawAgeWarning` in `showAddToScheduleModal`.
- **4. Owners (and P) can browse:** before, every page load ran `openOwnerTools`, which always ended on the dashboard, so a signed-in owner opening `#camp-1921` or `#contact-1`, or refreshing, was pulled to the dashboard. Now the dashboard opens only (a) right after signing in (a sign-in on a page that was signed out, or a page opened from a sign-in link), or (b) when the address is `#owner` / `#admin` (a refresh there). New menu entry (top bar and phone menu): "Camp dashboard" for owners, "Review edits" for P; hidden for everyone else and after log out. Code: `openOwnerTools(userId, justSignedIn)`, `openDashboard`, `syncDashboardNav`, `_route.dashWanted`, `_wasSignedOut` in the auth handler.
- **5. Sign-in links:** `ARRIVED_BY_SIGNIN_LINK` is read once, just before `supabase.createClient` (which clears the address): `access_token=`, `type=magiclink` or `type=invite`. A fresh magic link or invite link still opens the dashboard (or the review page for P), even when Supabase reports only INITIAL_SESSION.
- **Tests:** new `tests-site/session23-usability.test.mjs` (13 tests; 10 fail on the old page, and all 3 sign-in-link tests fail when the link is read after `createClient`, as they should). `fake-supabase.js`: new `signInLink` setting (a page opened from that person's link; the address is cleared when the client starts, and only INITIAL_SESSION is sent). `page.mjs`: `review(…, 'reject')` answers the new question; new Session 23 helpers. No other test file changed. Full suite: 419 pass, 0 fail. Screenshots checked at 390×844 and 1280×800.

## Session 24: owners are not asked for a price – Dec 11, 2026
Branch `build1-session24-hide-price` (from `main`). Merged into main in ad14609 and pushed. No database change.

- **Decision (P, Dec 11):** PopCamps shows no price on any listing yet, so camp owners are not asked for one.
- **Change:** new switch `OWNER_ASKS_PRICE = false` next to `PHOTOS_ENABLED`. While it is off, the owner dashboard's Price field (Summer 2027) is hidden and left empty. `readOwnerForm` never reads it, so "Send for review" never sends `price_text`, and a stored price can't be blanked or changed. The `price_text` column, the approve step (`OWNER_FIELDS.season`) and the review page's "Price" row are kept for later.
- **Checked:** "Add my camp" and "Change my camp's info" have no price field. Camp pages and cards never show `price_text`, and last summer's dates already drop "$" amounts (`stripPrice`). Live data, read-only: no "$" in camp names, descriptions, hours, schedule notes or session labels. One stored price: `camp_seasons` 1089 (camp 1921), "$100 a week", shown nowhere and left as is. The "prices can change" disclaimer is kept (P).
- **Risk:** a request sent before this change that already carries a price would still apply it on approval; it would show as a "Price" row on the review page.
- **Tests:** new `tests-site/session24-hide-price.test.mjs` (3 tests; the 2 main ones fail on the Session 23 page and with the switch on). `fake-supabase.js`: new `seasonPatch` setting (a camp's 2027 season row changed as it starts). `page.mjs`: `owner.priceShown()`, `owner.setHiddenPrice()`. No other test file changed. Full suite: 422 pass, 0 fail. Screenshot of Summer 2027 at 390×844.

## Session 25: pre-launch "should fix" round – Dec 11, 2026
Branch `build1-session25-should-fix` (from `main`). Merged into main in 61fd5c6 and pushed. No database change.

- **1. Dates:** the footer's "©" year is today's year (`#foot-year`). Terms' "Last updated March 30, 2026" has the Privacy line's look; date and legal text unchanged.
- **2. Used or expired emailed links:** `LINK_PROBLEM` reads the error once, before `createClient`, and takes it out of the address. The reset window then opens as "This link doesn't work anymore", with "This link has expired or was already used." (other errors: "This link didn't work."), "Send reset link", and "Camp owner? Get a new login link" (opens `#admin-login`). A signed-in person stays signed in.
- **3. Password windows:** "Confirm new password" ("The passwords don't match. Try again."); "Done" is now "Close", white and outlined. "Set a new password" closed without saving signs the person out on this device ("Logged out. See you soon!"). Closed while it is being saved: a saved password keeps them logged in, a refused one signs them out.
- **4. Age warning:** under the child picker (the camp's ages) or right under the sessions (a session's own ages); one at a time, same words.
- **5. Review page:** the camp's name links to `#camp-<id>` in a new tab, with "Camp ID 36 · Issaquah" under it; a camp no longer there: "Camp ID 99999 (no longer listed)".
- **6. Age filter:** a camp with no ages (listing or 2027 sessions) is left out when an age is chosen. Live data: 4 camps (1724, 1725, 1919, 1920). Their real ages are still to be found.
- **7. Log out:** home at once for everyone (owners no longer land on "For camp owners"); `signOut({ scope: 'local' })` finishes in the background, so other devices stay signed in. A log-in or sign-up right after waits for it. A saved sign-in being read at that moment no longer signs the person back in (`_logOuts`).
- **8. Camp types:** `TYPE_CHOICES` (9) fills the owner dashboard, the Change form and the old hidden form (`typeOptions`). A camp's own value not on the list stays choosable on the dashboard. "Arts & Crafts", "Outdoor" and "Chess" are no longer offered. "Add my camp" still asks no type (P).
- **Also:** Privacy's four `#profile` links are `#family` (address and visible text only). Sign-up, log-in and password messages stay until something is typed (the child form's still go after 4 seconds).
- **Notes fixed:** Sessions 23 and 24 marked merged; CLAUDE.md camp counts (Dec 11) and type list.
- **P's decisions:** "Listings updated weekly" stays (the weekly link checks already run). Not this round: Terms and Privacy wording, "Clear my data" waiting for Supabase.
- **Tests:** new `tests-site/session25-should-fix.test.mjs` (21 tests; 20 fail on the old page, the other guards 2027 session ages in the age filter). `fake-supabase.js`: `signOut` knows scope 'local', new `signOutDelay`. `session12.test.mjs`: "Done" is "Close". `page.mjs`: new Session 25 helpers. Full suite: 443 pass, 0 fail. Screenshots checked at 390×844 and 1280×800.
- **To try after going live:** one real used reset link (the tests use a stand-in for Supabase).

## Session 26: new logo – Dec 11, 2026
Branch `build1-session26-logo` (from `main`). Merged into main in adb6097 and pushed. No database change.

- **Color:** "Pop" in the top bar is teal #0F9A85 (P's choice: 3.18:1 on #F2F4F3; #12A48E was 2.83:1). "Camps", size, weight and letter level unchanged. The top bar is the only place the site shows the logo, and it is pale at every time of day, so the lighter teal #3FD1B8 is used only in the tab icon.
- **Letters:** each letter of "Pop" is its own box. The button is named "PopCamps" (`aria-label`) and the letters are hidden from screen readers. A tiny margin after the "P" puts back the font's own spacing: 111.83px wide, was 111.81px.
- **Motion:** P, o, p rise 0.16em one after another, 0.08s apart, 0.6s in all: once when the page loads (when the font is there, 1 second at most), on mouse hover and on keyboard focus. Not on a finger's tap, not when changing screens, never with "reduce motion". Code: `startLogoHop`, `m-hop`.
- **Tab icon:** `favicon.svg` is a drawn "P" (#3FD1B8) on #143430, lined up with the pixels at 16px.
- **Notes fixed:** CLAUDE.md's H1, sharing image size and footer text.
- **Tests:** new `tests-site/session26-logo.test.mjs` (11 tests; all fail on the old page). `harness.mjs`: the text-contrast check asks 3:1 of the logo (large, bold letters) instead of 4.5:1; `key('Enter')` now presses the focused button like a real one; new `moveTo`, `touchAt`. `page.mjs`: new logo helpers. Full suite: 454 pass, 0 fail. Screenshots checked at 390×844 and 1280×800.
- **Later (P):** new `og-image.png` (old logo), an iPhone home-screen icon, `PopCamps.mp4` (not used by the site).

## Session 27: a camp's sessions by week – Dec 12, 2026
Branch `build1-session27-sessions-by-week` (from `main`). Merged into main in 65cdb08 and pushed. No database change.

- **Header count:** it counted date ranges (Orkila "18 sessions" over 73 rows; Lutherwood "9 weeks" for 6). Now it counts what the list shows: "N sessions", or "8 weeks, 73 programs" when grouped. P approved replacing the Session 12 rule ("3 age groups in one week are one week"). 57 of the 81 camps with 2027 dates change.
- **By week:** from 20 sessions on (5 camps today: Orkila, Galileo Burien and Bellevue, Wolf Camp Lake Sammamish, Lutherwood). One closed row per week; a tap opens its programs. Under 20: the plain list, unchanged.
- **Week rule:** the week a session starts in; a Saturday or Sunday start goes to the next Monday's week (`weeksOfRange`, as the summer bar). Longer programs keep their full dates and say "2 weeks".
- **After P's review (Dec 12):** inside an open week the date column is gone and the name uses the whole row; dates show after the ages only when they differ from the week row's (16 of Orkila's 73). Age, grade and date ranges stay on one line, also in the plain list (`keepRanges`).
- **Look:** the site had no expand/collapse element, so the rows reuse the session rows, the `down` arrow, the menu's hover, the focus ring and the pop-ups' fade (P approved).
- **Tests:** new `tests-site/session27-weeks.test.mjs` (17 tests) with Orkila's real 73 sessions (`orkila-sessions.sample.json`). Changed, because the wording changed: `session12` (3) and `redesign` (1). `fake-supabase.js`: `dropSessions`. `page.mjs`: `campWeeks`, `forgetDatabase`. Full suite: 471 pass, 0 fail (454 before).
- **Screenshots:** `~/Documents/popcamps-backups/2026-12-12/session27-screens/` (Orkila, Jul 10–16 open, 320 and 1280 wide; `orkila-v2-*` after the review).
- **Later:** the add-to-calendar window still lists all 73 Orkila sessions in one long set.

## Session 28: My family's empty box – Dec 12, 2026
Branch `build1-session28-family-empty` (from `main`). Merged into main in 710520e and pushed. No database change.

- **No children:** "No children yet" / "Add a child to plan their summer." / "+ Add a child" in the site's own empty box (`.state` and `.btn`), full width. Before: a half-width white box on a computer, with the button below it.
- **One button:** My family's one add-child button stays in place in a wrapper (`#profile-add`); `renderProfileChildren` sets the wrapper's and the button's look. With children the wrapper has no class or style. No shared style changed.
- **Tests:** new `tests-site/session28-family-empty.test.mjs` (9 tests); `page.mjs`: `family`. No existing test changed. Full suite: 480 pass, 0 fail. Pictures of the old and new page with 1, 2 and 3 children at 320, 390 and 1280 px are identical, pixel for pixel.
- **Screenshots:** `~/Documents/popcamps-backups/2026-12-12/session28-screens/`.

## Session 29: Privacy policy and Terms corrected – Dec 12, 2026
Branch `build1-session29-legal-text` (from `main`). Merged into main in cd34ed5 and pushed. No database change.

- **Words only, approved by P:** both pages now describe only what PopCamps does. Structure, headings, links and styles unchanged; compared with the page before, only the listed sentences differ.
- **Privacy:** "Usernames" and "file storage" removed; approved camp owners' login added (sections 1 and 5); a child's profile needs an account (the old text said browser storage, which the site no longer uses); "Clear my data" deletes from the active database, copies may remain in private backups; GitHub Pages, Google Fonts and jsDelivr, Microsoft Outlook, Porkbun and Anthropic (Claude) added as providers; "Analytics and cookies" now says the city and age of a search are measured (the old text said nothing about children was sent).
- **Terms:** introduction and sections 2, 4, 5, 6, 7, 9, 19 and 20: camp information instead of "Contributions", no usernames, photos or comments, a simpler license, no promise of backups.
- **Dates:** December 12, 2026 on both. If merged on another day, change both dates and their tests (`session12`, `session25`, `session29-legal`) first.
- **Tests:** new `tests-site/session29-legal.test.mjs` (5 tests). Changed, because the words changed: `session2`, `session12`, `session25`. `page.mjs`: `legal`. Full suite: 485 pass, 0 fail (480 before).
- **Later:** camp photos, if turned on, would be stored with Supabase: update both pages then.

## Session 31a: passwords need 8 characters – Dec 12, 2026
Branch `build1-session31a-password-8` (from `main`). Merged into main in 024b21b and pushed. No database change.

- **Why:** P set Supabase's minimum password length to 8. The page still said 6, so a 6- or 7-character password only got "That didn't work. Try again."
- **Page (4 lines):** sign-up and "Set a new password" say "Min. 8 characters", check for 8, and say "Password must be at least 8 characters." Logging in never checks the length, so an older, shorter password still works. Look and layout unchanged.
- **Tests:** new `tests-site/session31a-password.test.mjs` (4 tests; 3 of them fail on the page before). `fake-supabase.js` refuses under 8 for a new password, like the live setting. The shared test password has 8 characters (`page.mjs`, `harness`); `session12`: the message. Full suite: 489 pass, 0 fail (485 before).
- **Screenshots:** `~/Documents/popcamps-backups/2026-12-12/session31a-screens/` (both forms, 320 px, empty and with the message).
- **Git:** commits from this Mac now use P's GitHub noreply address (global Git setting). Older commits keep the old address; no history rewrite.

## Session 31: the page tells the truth when a sign-in has ended – Dec 13, 2026
Branch `build1-session31-signin` (from `main`). Merged into main in 0fc3356 and pushed. No database change. From the pre-launch audit, Phase B (findings B1–B4 and B6).

- **B1 (P1), false "saved":** with an ended sign-in the database changes 0 rows and reports no error, so the page said "Note saved", "Removed from calendar" or "Your data has been cleared" while nothing had happened. `saveToAccount` now checks the sign-in before each change, and again when no row changed. Then: "You’ve been logged out, so nothing was changed. Log in and try again.", and the log-in window.
- **B2, other tabs:** logging out, or another person logging in, in another tab now clears this one too (at once, or on coming back to it). The camp owner's dashboard and the review page make way for the home page.
- **B3, reset link:** only the tab opened from the link asks for a new password. Before, every open tab did, and closing it in one logged out both.
- **B4, hearts before sign-up:** stored at sign-up or log-in, each once. Before, they were lost.
- **B6, Clear my data:** signs out on this device also without a connection.
- **Side effects, approved by P:** text being typed when the sign-in ended is lost; after "Clear my data" other devices stay signed in to the empty account; hearts of a visitor are still lost on a reload before signing up.
- **Found, not changed:** the email typed in the owner login box stays in that hidden box after logging out (as before, with the ordinary Log out too).
- **Tests:** new `tests-site/session31-signin.test.mjs` (32 tests, 28 of them fail on the page before), with the owner's dashboard and the review page. `fake-supabase.js`: another tab's news, a list of rows in one insert, a sign-in that can't be renewed. `page.mjs`: the reset link opens with its real address. No existing test changed. Full suite: 521 pass, 0 fail (489 before). Also tried with the real Supabase library against a local stand-in server.
- **Page diff:** `~/Documents/popcamps-backups/2026-12-12/session31-plan/session31-index-changes.diff` (the plan) and `~/Documents/popcamps-backups/2026-12-13/session31-build/` (as built).

## Session 32: security round – Dec 13, 2026
Branch `build1-session32-security` (from `main`). Merged into main in c984ae9 and pushed. No database change. From the pre-launch audit (F2, F3, F4, F7, B5).

- **F2, approving a camp owner (`CLAUDE.md`):** look for the email in Users first. If the account already exists, the person resets the password and replies from that address, every older sign-in is ended (`delete from auth.sessions …`, run by the reviewer after P's yes), one hour passes, and only then is the `camp_owners` row added.
- **F3, pinned code:** supabase-js 2.120.0 (what `@2` gave until now) with its fingerprint. Chrome accepts the real file and refuses one with a character added. New versions no longer arrive by themselves.
- **F7 and B5, messages:** the owner login tells "no login for this email", "too many tries" and "no connection" apart; "Too many tries. Wait a few minutes and try again." also at sign-up, log-in, reset link and new password.
- **Leaked passwords:** refused at sign-up and "Set a new password" (Have I Been Pwned; only 5 characters of the password's code leave the page; the parent goes on when the service is down or slower than 3 seconds). An older version from April was removed as unused code on Nov 30. New line in the Privacy policy; both legal pages dated the merge day.
- **F4, limits in the page:** the fields whose text PopCamps stores or receives stop at a length. The longest live camp data fits (camp name 90, website 161, description 415, hours 87). Not in the old hidden forms. Database limits: Session 33.
- **Owner login box:** emptied on logging out (found in Session 31).
- **Tests:** new `tests-site/session32-security.test.mjs` (13 tests, 10 of them fail on the page before). `harness.mjs` answers the password check itself and takes the fingerprint off for the stand-in; `fake-supabase.js`: too many tries. Changed, because the words changed: `session12`, `session25`, `session29-legal`. Full suite: 534 pass, 0 fail (521 before).
- **Screenshots and diffs:** `~/Documents/popcamps-backups/2026-12-13/session32-screens/`, `session32-plan/` and `session32-build/`.

### Deferred
F6 sender shown on the review page; F8 framing and allowed code sources; CAPTCHA; DMARC tightening. Deferred by P, Dec 12, 2026.

### For a later session (P, Dec 13, 2026)
The owner login box still says "Already claimed your camp? Log in to manage your listing." P avoids the word "claim". Suggested: "Already manage a camp on PopCamps? Log in to update your listing."

## Session 33: limits in the database – Dec 13, 2026
From the pre-launch audit (F4, F5). No change to the site. Run in the Supabase SQL editor by P's reviewer, after P's yes, ~22:20 PT.

- **Before:** the read-only check said "ok" on every line; 0 calendar rows used another parent's child.
- **F4, lengths:** 11 limits on `user_children`, `user_profiles`, `user_schedules` and `camp_edit_requests`, a little above the page's own.
- **F5, own children only:** a calendar row must use a child of the same parent. Before, a row with another parent's child was accepted.
- **After:** 13 of 13 rules present and checked. No row or access rule (RLS policy) changed. The undo file was not run.
- **Tested before:** in a temporary offline Supabase Postgres 17 on this Mac, with made-up data: good saves pass, bad ones are refused, the undo restores the structure.
- **Files:** `~/Documents/popcamps-backups/2026-12-13/sql/` (`session33-1-…` check and results, `session33-2-…` run, `session33-3-…UNDO`).
- **Tests:** `fake-supabase.js` has the 13 rules and new `session33-limits` tests (2); merged into main in d434dde and pushed (Dec 13). Full suite 536 pass.

## Session 34: the calendar and family say what is true – Dec 15, 2026
Branch `build1-session34-family` (from `main`), approved by P and merged into main in ce8a1c6 (merge commit) and pushed on Dec 15, 2026. Full suite on main: 554 pass, 0 fail. Live check (read-only, signed out): the live page equals main, 958 cards + 153 programs load, no script errors, `#calendar` opens the log-in window. No database change. From the pre-launch audit, Phase C (C1 step 1, C2, C3).

- **C1, session names:** a calendar entry stores only its dates. 289 of 549 live sessions (27 camps) share their dates with a differently named session, so the card could name the wrong one ("Dinosaurs" for "Robots"). Now a card names a session only when every session on those dates has that name.
- **C2, loading:** when the camps were slow or failed, My calendar said "Your summer calendar is empty" and My family "No children yet", and adding Maya again stored a second Maya. Now: "Loading your calendar…" (saved camps, family), or "Could not load your …" with "Try again"; no "+ Add child" until the family is read; adding a child or a camp meanwhile says "Your calendar is still loading. Try again in a moment." or the "couldn't load" message.
- **Asked by P (Dec 15):** logging in from "+ Add a child" while the camps were still loading stopped at "still loading". Now the child form opens once the family is here (once; not when it can't be read). "Add to my calendar" already went on; a test now shows it.
- **C3, removed camps:** an entry of a camp no longer listed vanished from the calendar (still stored). Now it stays: "This camp isn’t listed anymore", its dates and note, which can be changed or removed ("View camp page" and the calendar file left out). It still counts in "weeks planned". Saved: "1 saved camp isn’t listed anymore. Remove".
- **Tests:** new `tests-site/session34-family.test.mjs` (18 tests; on the page before, 11 of the first 15 fail, and on the approved plan the "+ Add a child" log-in test fails). `page.mjs`: helpers for these screens. `fake-supabase.js`: `.in()` on the parent tables. No existing test changed. Full suite: 554 pass, 0 fail (536 before). Also tried with the real Supabase library against a local stand-in server.
- **Plan, diffs and screenshots:** `~/Documents/popcamps-backups/2026-12-13/session34-plan/` and `~/Documents/popcamps-backups/2026-12-15/session34-build/`.

### Next (decided by P, Dec 13–15, 2026)
- **Session 35** (done Dec 15, see below; with SQL and undo for P's reviewer): store the chosen session with each calendar entry (its name back on the card; a morning and an afternoon session of one camp in the same week); allow two entries of the same camp for one child when one ends on the day the next starts (e.g. Sunset Lake's Sunday changeover; real overlaps stay refused); store the camp's name with each calendar entry and saved camp, so a removed camp's card can say which camp it was (e.g. "Camp Firwood — isn't listed anymore").
- **Session 36:** C4–C12 of the audit, and "Remove from calendar" shows "Removed · Undo" for a few seconds (no question first). The other "decisions to revisit" of Phase C stay as they are.
  - Added by P, Dec 16 (from the two-account test): after a log-out in another tab, My calendar must not say "Your summer calendar is empty" or show "+ Add child"; show a clear signed-out view instead (e.g. "You've been logged out. Log in to see your calendar."), using existing styles. Seen live: `~/Documents/popcamps-backups/2026-12-16/two-account-plan/screens/A-tab1-after-logout.png`.

## Session 35: the calendar remembers the session and the camp's name – Dec 15, 2026
Database step done first; page on branch `build1-session35-sessions` (from `main` 92709a0), merged into main in 071743a and pushed (Dec 16, after P's review).

- **Database (run by P's reviewer after P's yes):**
  - File 1 `session35-1-check-READ-ONLY.sql`: every "must" line passed (results: `2026-12-15/sql/session35-1-results-2026-12-15.txt`). That file first gave ~16:30 PT for file 1 and ~16:25 PT for file 2; P's reviewer added a correction line: the order was file 1, then file 2.
  - File 2 `session35-2-sessions-names-2026-12-15.sql` (md5 fd7437f65d031e77b925fed0345a30b1) ran unchanged ~16:25 PT: 5 of 5 checks ok; 17/17 calendar rows and 3/3 saved rows got `camp_name`, 4 calendar rows got `session_id`, as file 1 predicted.
  - Undo `session35-3-sessions-names-2026-12-15.UNDO.sql` (md5 938c57431a3ac42ec32e74f00faeb0a0) not run. Rehearsed beforehand in an offline Postgres 17.12 (container removed). Checked read-only afterwards with the website key: both new columns are there.
- **Page:** exactly the plan's diff.
  - The session picked is stored and named on the card; a morning and an afternoon session of one camp in one week.
  - Touching dates (an overnight changeover) allowed; real overlaps still refused.
  - One clash rule for adding, the calendar's "Overlap" and the entry window (P, Dec 15: also between two different camps when both camps' hours are known and apart).
  - Removed camps and saved camps named by the stored name.
  - Hours on a card never break in the middle (`.block-when .nw`).
- **Tests:** new `tests-site/session35-sessions.test.mjs` (12; on the page before, 8 fail). Stand-in: the new columns, the 200 limits and the new unique rule (default). Changed on purpose:
  - `flow.test.mjs` #7 "dates sharing one day" became "the last day only" (touching is now allowed).
  - `harness.test.mjs` column lists.
  - Two `session34-family` tests now remove the stored session / name first, so they still test older entries.
  - Full suite: 566 pass, 0 fail (554 before).
- **Release (Dec 16):** merged into main in 071743a and pushed; full suite on main 566 pass, 0 fail. Live check (read-only, signed out): the live page equals main; 958 cards + 153 programs in ~2.1 s; the pinned supabase-js 2.120.0 loaded (200); the Session 35 code is there; `#calendar` opens the log-in window; no script errors; nothing sent. Undo only with the page back first.
- **Live check after log-in:** done Dec 16 with the two-account test (see below): passed.
- **Plan, SQL, diffs and screenshots:** `~/Documents/popcamps-backups/2026-12-15/session35-plan/` (as built: `session35-everything-as-built.diff`) and `~/Documents/popcamps-backups/2026-12-15/sql/`.

## Two-account live test (after Session 35) – Dec 16, 2026
Run on the live site after P's yes. Test accounts popcamps.inbox+test1 / +test2@outlook.com (children "Testa" 6, "Testb" 10). P typed the passwords; Claude never read a password box (P's rule since Dec 16: nothing may read or inspect a password box, not even its length). Two separate Chrome windows with new, empty profiles; Google Analytics blocked. Plan, results, screenshots and raw answers: `~/Documents/popcamps-backups/2026-12-16/two-account-plan/`.

- **A. Each parent can't touch the other's data: 40/40 passed, both directions.** Reading the other's children, calendar, saved camps or profile gave nothing; renaming, deleting or changing them changed 0 rows; adding rows under the other's account was refused (42501); a calendar entry for the other's child, or moving one's own entry to it, was refused (23503); giving one's child to the other account was refused (42501). Signed out, all four parent tables return nothing.
- **B. Session 35 live: passed.** PNB Jul 5–9 "The Nutcracker · 9am–12pm" + "Frozen · 1pm–4pm" both on the calendar, no "Overlap"; the same session again refused ("Already on Testa's calendar…"); touching Camp Casey (Jul 26–28 / 28–30) and Sunset Lake (Jun 27–Jul 4 / Jul 4–11) weeks both added, no "Overlap"; session_id and camp_name stored on every entry, camp_name on hearts; same after refresh.
- **C. Log-out in another tab: passed.** The open tab noticed within ~1 s, cleared the calendar and closed the open entry, so an unsaved note was never sent (the save-time check was not reached). After logging in again nothing had changed. Seen: that tab then says "Your summer calendar is empty" with "+ Add child", now a Session 36 item.
- **Setup notes:** the first sign-up tries said "data leak": the check itself worked normally in the test windows (keyboard input was the cause). The first add-child script left the empty "add your first child" window open; closed with Cancel, nothing added.
- **Removal (P's yes):** "Clear my data" in both windows ("Your data has been cleared. Sorry to see you go!", signed out, home page). P's reviewer then deleted the two logins with `2026-12-16/sql/remove-two-test-accounts-2026-12-16.sql` (md5 ea4bf076c5d67fb5224959babaa1a2c1) ~10:20 PT; the read-only check `two-account-removal-check-READ-ONLY.sql` gave 0 everywhere, 3 users in total as before (`two-account-removal-results-2026-12-16.txt`). Test windows closed and their profiles deleted.

## Audit Phases D and A: decisions – Dec 16, 2026
Reports: `~/Documents/popcamps-backups/2026-12-16/phase-d/PHASE-D-REPORT.md` and `2026-12-16/phase-a/PHASE-A-REPORT.md` (local probes only; Phase A ran on the Dec 8 backup, then again on a read-only copy of the live camp tables, see below). No change to the site or the database.

### Phase D (camp owners), decided by P
- **Session 37** (after Session 36): D-1 (asks before approving an older request when a newer one exists), D-2 (the owner dashboard checks the website the same way the change form does; approve checks website and registration link), D-3 (the same request is not sent twice), D-4 (Enter in the owner login box presses the button), plus D-5 as SQL + undo for P's reviewer (an owner can only send `status = 'pending'`).
- **Also Session 37, owner login message:** one message in every case: "If this email has a camp owner login, a link is on its way. Nothing arrived? Email hello@popcamps.one." It no longer says whether an email has an account.
- **Later:** owners of several camps. **P checks:** the Formspree plan limit and spam setting.

### Phase A (directory), decided by P
- **Session 38** (after Sessions 36 and 37): A-1, A-3, A-4, A-5, A-6, A-7, A-9.
  - A-1 and A-7: a provider (umbrella) matches an age, name or type search when one of its programs does.
  - A-3: "Seattle WA" and "Seattle, Washington" find Seattle; zip codes later.
  - A-4: nearby cities never drop a typed-city match; lists for cities without one; no "and nearby" when nothing is added.
  - A-5: when a provider's own programs match, show only the programs; show the provider card only when none of its programs match.
  - A-6: "Multiple locations" (any capitals, with or without ", WA") is never offered as a city.
  - A-9: a one-letter city isn't shown as a filter that isn't applied.
- **A-2 and A-8: P's reviewer handles them, not Claude.** A-2: Edgeworks 484, 485, 486 store ages 10–9 (programs 6–18), fixed as data with undo. A-8: links, in the weekly link check.
- **Live recheck (read-only, website key, Dec 16):** camps 1,111, camp_seasons 1,075, camp_sessions 549, run through the same local probes.
  - A-1: 7 providers show a narrower age range than their programs (Edgeworks ×2, Seattle Bouldering Project ×3, Seattle Parks, Washington Rush). Sunset Lake is no longer one (the backup's example).
  - A-2: confirmed.
  - A-3: confirmed ("Seattle WA" etc. give 0).
  - A-4: confirmed for cities without a list (Lake Stevens 22 camps, Whidbey Island, Medina, Bainbridge Island and 7 more) and for Factoria. The West Seattle camp is now "Seattle, WA", so that part is gone.
  - A-5: confirmed.
  - A-6: confirmed (132, 135, 1885).
  - A-8: of the 94 links flagged on Dec 8, 90 have a different link now and 3 camps are gone. 1 is still the flagged link: 186 Snohomish Valley Golf Center (suspicious). Links were not fetched.

## Audit Phase E (2026 vs 2027 data): decisions – Dec 16, 2026
Report: `~/Documents/popcamps-backups/2026-12-16/phase-e/PHASE-E-REPORT.md` (read-only copy of the live camp tables with the website key, local probes only). No change to the site or the database. P's reviewer checked the counts in the live database: they fit. Correction: every 2027 session starts in June–August 2027 and ends by Sep 3, 2027 (sessions 497 and 498, School of Rock Bellevue, camp 125, run Aug 30 – Sep 3, 2027: still summer 2027, fine).

### Decided by P
- **Session 38** (added to A-1, A-3–A-7, A-9):
  - E-1: in a date search only 2027 sessions count (as the "2027 dates posted" switch already does); last summer's dates never match. The date picker must not offer a 2026 search as if it were 2027. Found: "Until Jul 31, 2027" said "822 with 2027 dates on these days", 744 of them with no 2027 dates; Jul 6–10, 2026 said "384 with 2027 dates".
  - E-2: hours, before & after care and meals known only from the 2026 listing are labelled "Last summer (2026)", in the same style as "Last summer's dates (2026)", on cards, the camp page and My calendar. Ages stay unlabelled. Found: 880 of 958 cards have no 2027 dates (2026 hours on 562, care on 84, meals on 55).
  - E-3: the wording becomes "2027 dates not yet on PopCamps" (700 of 846 camps without 2027 dates were never checked).
- **E-4: P's reviewer handles it as a data fix with undo, not Claude** (7 descriptions with 2026 dates: Renton Civic Theatre 1354–1357, STS 1863–1865).
- **Later:** E-5 (a provider card's registration line comes from its first program) and an age limit on "Dates checked".
- **Checked and fine:** registration lines are never invented (12 of 14 match the saved page proof, 2 checked by hand by P on Dec 9); every camp with 2027 dates shows "Dates checked"; 2026 dates show only under "Last summer's dates (2026)".

## Audit Phase G (phone use and accessibility): decisions – Dec 16, 2026
Report: `~/Documents/popcamps-backups/2026-12-16/phase-g/PHASE-G-REPORT.md` (local tests with test data, 83 screenshots in `screens/`; 320/375/390/430 px, 768, 1024, 1280, 1440; real clicks and key presses; no password box read). No change to the site or the database. Full suite on main: 566 pass, 0 fail.

### Decided by P
- **Session 39 (accessibility, after Sessions 36–38):**
  - G-1: after a screen change, focus moves to the new screen's heading, as the owner page already does (`preventScroll`); Back to results returns focus to the name of the card the parent came from. Found: focus dropped to the page itself after every screen change.
  - G-2: Tab with the phone menu open no longer reaches the controls behind it.
  - G-3: the browser tab title changes with the screen (e.g. "Camp Sealth · PopCamps"); a title never includes a child's name.
  - G-4: the results screen gets a heading.
  - G-5: a "Skip to content" link.
  - G-6, if simple: with WCAG text spacing at 320 px, the calendar entry's dates and the results summary are no longer cut.
  - Added by P on Dec 17: at 320 px the top bar's "Sign up / Log in" button is cut off ("Sign up / L…"; found in Session 36, the same before it).
- **Later:** pixel font sizes (a browser's own font-size setting has no effect; zoom works).
- **After Session 39:** P does a short VoiceOver check on an iPhone.
- **Checked and fine:** no sideways scroll at any width; every control named, at least 44 px high (text links in sentences excepted) and with enough contrast; a focus ring at every keyboard stop; windows keep focus inside, close with Escape and return focus to their button; Back closes the top window first and returns to results at the same scroll; landscape and pinch zoom work.

## Audit Phase H (speed and sharing): decisions – Dec 16, 2026
Report: `~/Documents/popcamps-backups/2026-12-16/phase-h/PHASE-H-REPORT.md` (live, read-only, signed out, headless Chrome, Google Analytics blocked; Lighthouse reports in `lighthouse/`). No change to the site or the database. Measured on slow 4G: first paint 1.1 s, camps ready 3.4 s, 352 KB on a first visit (136 KB on a repeat visit); slow 3G: 3.1 s / 8.9 s. Lighthouse on a phone: performance 90–92, accessibility 100, best practices 100, SEO 92.
- **Analytics slip:** in 4 of 9 Lighthouse runs the Analytics block did not apply (Claude's quoting error), so 4 test page views reached Google Analytics on Dec 16, ~19:15 PT (recorded as `https://popcamps.one/`, nothing personal). P: leave them.

### Decided by P
- **Session 40 (speed and sharing, after Sessions 36–39):**
  - H-1: a new 1200×630 sharing picture under ~300 KB (designed by P's reviewer, approved by P); `og:image:width` / `height`, `og:image:alt`, `twitter:image:alt`, `og:site_name`; the iPhone home-screen icon (`apple-touch-icon`) from the approved icon design.
  - H-2: the Supabase code's `<script>` line (unchanged, with its fingerprint) moves to just before the main script, so the page draws while it downloads.
  - H-3: both camp pages (rows 1–1,000 and 1,001–) are asked for at the same time.
  - H-4: the page area is at least one screen tall, so the footer no longer jumps when the camps arrive.
  - H-5: the structured data says Washington; no `LocalBusiness`; no search address the page ignores (`?search=`); `og:url` with the slash, like the canonical; the meta description shortened.
  - H-6: the Privacy policy's opt-out link gets words instead of the bare address.
  - H-7: the results summary button's name includes the words it shows (voice control).
  - H-8: `PopCamps.mp4` is removed from the site (it stays in git history).
  - H-9: a small 404 page linking back to PopCamps. P allows this one extra file (an exception to the single-file rule).
  - H-10: the sitemap's date is brought up to date.
- **Checked and fine:** private screens (calendar, saved, family, owner, admin) can't be indexed (only `#…` addresses, content only after sign-in); Analytics never gets the `#…` part, so not a sign-in link's `#access_token`; internal files are not published; robots.txt and sitemap valid; the only image loaded is the favicon; the Back cache works; every database request was a read.
- **Later (launch and marketing):** every shared link shows the home page's preview, and Google knows only one PopCamps page (per-camp pages would need separate files or a build step).

## Fix order before launch (decided by P, Dec 16, 2026)
Everything from the audit is fixed before launch, in this order:
- **Session 36:** C4–C12, "Removed · Undo", and the signed-out My calendar view after a log-out in another tab.
- **Session 37:** D-1 to D-4, D-5 (SQL + undo for P's reviewer), and the single owner-login message.
- **Session 38:** A-1, A-3 to A-7, A-9, and E-1 to E-3.
- **Session 39:** G-1 to G-6, and the top bar's "Sign up / Log in" cut off at 320 px (added by P on Dec 17).
- **Session 40:** H-1 (with the sharing picture P's reviewer designs and P approves), H-2 to H-10, the iPhone home-screen icon, and a `CLAUDE.md` line about the one allowed 404 file.

Each session: plan with exact changes (diff saved for P's reviewer) → P's yes → build on a local branch from main, full suite, notes, local commit, as-built diff → P's review → merge (merge commit, no force), full suite on main, push, live check, notes "merged and pushed". A database change: SQL + undo for P's reviewer, run only after P's yes and before the page that needs it. Existing elements and styles only; nothing that works changes unless the plan says so and P approved it.

## Session 36: the calendar's last audit fixes (C4–C12), "Removed · Undo", the signed-out view – Dec 16, 2026
Branch `build1-session36-calendar` (from `main` d38d60b). **Merged and pushed** on Dec 17, 2026, after P's review: merge commit 84814e7 (no fast-forward, no force); full suite on `main` 593 pass, 0 fail. No database change. Plan approved by P on Dec 16 with answers: the signed-out view only after a log-out in another tab; Undo 8 seconds; wording as planned; the one style line for Undo allowed.

- **C4:** a card says "Not running in 2027" or "Not on the camp’s 2027 dates" (orange, like "Overlap"); the entry window explains in the yellow note box. Part of a session, sessions back to back, camps without 2027 dates and removed camps are never flagged.
- **C5:** closing the entry window with unsaved changes (✕, Escape, tap outside, Back, "View camp page") asks "Discard your changes?" ("Discard changes" / "Keep editing", the look of "Reject these changes?"). Save and Remove never ask.
- **C6:** the calendar file has its ID and time stamp, marked commas, semicolons and backslashes, folded long lines, the camp's city and website; dates no longer shift in far time zones. **P checks it on the iPhone and in Google Calendar after the merge.**
- **C7:** moving an entry's start keeps its length (entry window only).
- **C8:** one day reads "Jul 5".
- **C9:** Cancel and ✕ of the add window are off while it saves.
- **C10:** "Find camps" in an open week clears the filters like "Clear all" (the typed city stays), then age and week.
- **C11:** a refused save because something is gone (e.g. a child removed on another device): "That wasn’t saved: something changed since this page was loaded. Please reload the page." Other failures keep their messages.
- **C12:** after Save the keyboard returns to the same card.
- **Removed · Undo:** no question first; 8 seconds; the keyboard goes to Undo, then to the card in its place; Undo stores the same entry again (a new row id) and says "Back on Maya’s calendar". Already removed on another device: just "Removed".
- **Signed-out view:** after a log-out in another tab, My calendar, Saved camps and My family show "You’ve been logged out / Log in to see your … / Log in" in the site's empty box, without "+ Add child", until the next log-in or a reload. Logging out on the same tab is unchanged.
- **Added by P at approval:** the bottom message had the same dark green as the footer and almost disappeared over it. It now has the light edge of the outlined buttons (`1.5px solid var(--line)`); checked over the footer and over the light page at 320 and 390 px.
- **Found, not changed:** at 320 px the top bar's "Sign up / Log in" button is cut ("Sign up / L…"), the same on `main`. Added to Session 39's list by P on Dec 17.
- **Tests:** new `tests-site/session36-calendar.test.mjs` (27; on the page before, 21 fail and the 6 "nothing changes" checks pass). `page.mjs`: Session 36 helpers, and `closeEntry` answers "Discard changes" when asked. Changed on purpose: `session34-family` C3 and `session31-signin` B1 (the removal message). C11's "session removed" case can't be tested here (the stand-in doesn't model that link); the child case is. Full suite: 593 pass, 0 fail (566 before).
- **Plan, diffs and screenshots:** `~/Documents/popcamps-backups/2026-12-16/session36-plan/` (with the Phase C report, copied from the Dec 13 session record) and `~/Documents/popcamps-backups/2026-12-16/session36-build/`.
- **Live check (Dec 17, read-only, signed out, analytics blocked):** popcamps.one serves the new page; 958 camps loaded, the home cards shown; the pinned Supabase file (supabase-js 2.120.0) loaded with 200; no script errors, no failed requests, no writes to Supabase. Script and output: `~/Documents/popcamps-backups/2026-12-17/session36-merge/`.
- **Still for P:** check the calendar file (C6) on the iPhone and in Google Calendar.

## Session 37: camp-owner fixes D-1 to D-4, D-5 as SQL, one owner-login message – Dec 17, 2026
Branch `build1-session37-owners` (from `main` 851a32a). **Merged and pushed** on Dec 17, 2026, after P's review: merge commit 3f23666 (no fast-forward, no force); full suite on `main` 604 pass, 0 fail. Plan approved by P on Dec 17 with these answers: keep "Check your connection" when the service can't be reached; wording as planned; refuse an empty website in the dashboard; plus the new login-box line.

- **D-1:** Approve & publish on a request, when a newer request for the same camp is still waiting or was already approved, first asks "Approve the older request?" The question reads: "A newer request for <camp>, sent <date, time>, is still waiting / was already approved. Approving this older one can undo its changes." The answers are "Approve older request" or "Cancel", in the look of "Reject these changes?". The page asks the database at that moment. Rejected requests don't count. With no newer request, nothing is asked.
- **D-2:** the dashboard's Website is checked like "Change my camp's info" ("Enter your camp's website, for example mycamp.org"). "mycamp.org" is sent as "https://mycamp.org". The same address without https counts as no change. Emptying it is refused. The registration link must also be a real address ("The registration link must be a web address, for example https://mycamp.org/register"). Approve refuses a website that isn't one ("The website isn't a web address.") and such a registration link; an older "mycamp.org" request is published as https.
- **D-3:** the same changes as the request still waiting give "These changes are already waiting for review." and nothing is sent. This also works after a refresh or a new log-in (compared with the stored request, whatever order its parts are in). After a rejection the same changes can be sent again.
- **D-4:** Enter in the owner login box presses "Send login link". While sending, a second Enter does nothing (one link).
- **Owner login message:** "If this email has a camp owner login, a link is on its way. Nothing arrived? Email hello@popcamps.one." in the green box, for an email with a login, without one, and for "too many tries". Only "service can't be reached" (`AuthRetryableFetchError`) still says "That didn't work. Check your connection and try again."
- **Added by P at approval:** the login box's line is now "Already manage a camp on PopCamps? Log in to update your listing." (P avoids the word "claim"). No test expected the old text.
- **D-5 (database, run Dec 17, ~12:37 PT):** `~/Documents/popcamps-backups/2026-12-17/sql/session37-2-owner-requests-pending-2026-12-17.sql` (undo `session37-3-…UNDO.sql`, not run). It adds `status = 'pending'` to the INSERT rule "Owners can submit requests". File 1 (read-only) was run by P's reviewer on Dec 17, ~12:05 PT (`session37-1-results-2026-12-17.txt`): the rule is exactly the Dec 1 rule, status defaults to 'pending', 0 edit requests stored. File 2 was run by P's reviewer after P's yes, Dec 17 ~12:37 PT: "Success. No rows returned". Checked after (read-only): the INSERT rule "Owners can submit requests" now ends with AND (status = 'pending'); "Admins can update requests" and "Users can view own requests" unchanged. Details: `session37-1-results-2026-12-17.txt`. The page doesn't depend on it (it always sends 'pending').
- **Tests:** new `tests-site/session37-owners.test.mjs` (11). On the page before: 8 fail; 3 pass (2 "nothing changes" checks and D-5, which is the stand-in's rule). `fake-supabase.js` models D-5 (setting `rules: 'beforeD5'` for the old rule), counts owner login links, and has a 'network' failure for sign-in as supabase-js reports it. `page.mjs`: `approveRequest`, `olderAnswer`, `ownerLogin.enterTwice` / `intro`, `sendRaw` with a status. Changed on purpose: `session32-security` F7 and the two "owner login box is empty" tests (the new message), and `session33-limits` (the status length rule is checked under 'beforeD5', since after D-5 only 'pending' can be sent). Full suite: 604 pass, 0 fail (593 before).
- **Plan, diffs and screenshots:** `~/Documents/popcamps-backups/2026-12-17/session37-plan/` and `~/Documents/popcamps-backups/2026-12-17/session37-build/`.
- **Live check (Dec 17, read-only, signed out, analytics blocked):** popcamps.one serves the new page; 958 camps loaded, the home cards shown; the pinned Supabase file (supabase-js 2.120.0) loaded with 200; no script errors, no failed requests, no writes to Supabase; the owner login box (`#admin-login`) shows "Already manage a camp on PopCamps? Log in to update your listing." Script and output: `~/Documents/popcamps-backups/2026-12-17/session37-merge/`.
- **D-5 done:** file 2 run by P's reviewer after P's yes (Dec 17, ~12:37 PT), result above. Nothing left for Session 37.

## Session 38: the directory (A-1, A-3 to A-7, A-9) and 2026 vs 2027 data (E-1 to E-3) – Dec 17, 2026
Branch `build1-session38-directory` (from `main` adc1d85). **Merged and pushed** on Dec 17, 2026, after P's review: merge commit 3dfa1be (no fast-forward, no force); full suite on `main` 637 pass, 0 fail. No database change. Plan approved by P on Dec 17 with these answers: (1) a provider card shows the whole age range of its programs; (2) the three E-3 texts as planned, the three "posted" texts kept; (3) the Overlap check never uses 2026 hours, with a test; (4) the `NEARBY_MORE` lists as planned. Analytics counting "Seattle WA" as "Seattle, WA": fine.

- **A-1 / A-7:** a provider matches an age, name or type when it or one of its programs does. Age: the provider's own ages or a program's, so a gap between programs is no match.
- **A-1 (P's answer 1):** a provider's card and page show the whole range of its own and its programs' ages ("Ages 4–15"). The owner's "Change my camp's info" form still starts from the provider's own ages.
- **A-5:** a provider's card is left out when one of its programs is in the results (both date groups); it shows only when none match.
- **A-3:** "Seattle WA", "Seattle, Washington" find Seattle; the summary reads "Seattle". Analytics records "Seattle, WA". Zip codes later.
- **A-4:** Nearby keeps every typed-city match and adds its cities. New lists for 43 cities (`NEARBY_MORE`, each pair both ways; the old list unchanged; Factoria with Bellevue, Newcastle, Mercer Island). "and nearby" and the "Nearby cities" tag only when Nearby adds a city with camps (still none for 14 far-off cities: Brinnon, Centralia, Clarkston, Goldendale, Hoodsport, Longview, Mazama, Naches, Newport, Pasco, Port Townsend, Pullman, Spokane, Trout Lake).
- **A-6:** "Multiple locations" (any capitals, with or without ", WA") is never offered as a city (dropdown, chips, the owner's city dropdown); the camps are still listed.
- **A-9:** one letter in the city box: all camps, no tag, "All of Washington".
- **E-1:** a date search counts only 2027 sessions; `campHasSessionInRange` and `parseSessionDate` removed. The search's date fields (home and Filters) start at Jan 2027; an address's dates before 2027 are dropped.
- **E-2:** hours known only from the 2026 listing, and before & after care and meals (2026 listing only), say "Last summer (2026)": card line ("Last summer (2026): 8:30am–3:30pm"), the camp page tiles (small grey line), My calendar cards. Ages unlabelled.
- **Overlap (P's answer 3):** the calendar's Overlap check (`entryHours`) never uses 2026-only hours (14 live camps with 2027 dates had them).
- **E-3:** "2027 dates not yet on PopCamps" (cards, camp page), "2027 dates not yet on PopCamps (N)" (date-search heading), "Most camps' 2027 dates are not yet on PopCamps. …" (empty 2027 search). The three "posted" texts unchanged.
- **Test names added to existing elements:** `search-nearby`, `filter-nearby` (the two Nearby switches), `umbrella-ages` (a provider page's ages). Nothing visible changed.
- **Tests:** new `tests-site/session38-directory.test.mjs` (33). On the page before: 27 fail; 6 pass ("nothing changes" checks, and "Seattle, WA" / "Washington", which already worked). `page.mjs`: Session 38 helpers (`nearby`, `cityOptions`, `locationChips`, `lastSummerLines`, `providerAges`, `datePrev`, `openFilters`). Changed on purpose: `redesign` (3 tests: E-3 texts, the E-2 label on the program card without 2027 tables), `session1` (2: the heading), `session19-dates-filter` (2: the heading; A-5 in Shoreline: the dated program without the provider card, and Playmakers in its place with the switch off). Full suite: 637 pass, 0 fail (604 before).
- **Plan, diffs and screenshots:** `~/Documents/popcamps-backups/2026-12-17/session38-plan/` and `~/Documents/popcamps-backups/2026-12-17/session38-build/`.
- **Live check (Dec 17, read-only, signed out, analytics blocked, only address changes after "#"):** popcamps.one serves the new page (live ~50 s after the push); 959 camps loaded; the pinned Supabase file (supabase-js 2.120.0) loaded with 200; no script errors, no failed requests, no writes to Supabase. "Seattle", "Seattle WA" and "Seattle, Washington" all give 305 camps, "Seattle · Any age". 576 of 959 cards say "Last summer (2026): …"; 881 say "2027 dates not yet on PopCamps", none "not yet posted". Example: Pacific Science Center Camps (6), card "Seattle · Ages 5–13 · Last summer (2026): 9am–4pm", page Hours 9am–4pm with "Last summer (2026)". Trackers Earth – Kirkland (1921–1935, added today): all 15 loaded (1921 provider, 14 programs); Kirkland + name "Trackers" lists the 14 programs without the provider card (A-5); `#camp-1921` opens the provider page "Ages 5–18". Script and output: `~/Documents/popcamps-backups/2026-12-17/session38-merge/`.

## Session 39: accessibility G-1 to G-6, and "Sign up / Log in" at 320 px – Dec 17, 2026
Branch `build1-session39-a11y` (from `main` 6bd88c5), commit 3913035. **Merged into main in 1fbe25f (merge commit) and pushed on Dec 17**, after P's review; full suite on main 655 pass, 0 fail. No database change. Plan approved by P on Dec 17 with these answers: (1) windows without a field to start on start on their title, the others unchanged; (2) the results summary may show whole on two lines at 320 px; (3) the tab titles as planned; (4) the three new style lines.

- **G-1, screens:** after a screen change the keyboard (and a screen reader) starts at the new screen's heading, without a ring, as the owner page already did (`focusScreen`, `screenHeading`). Only when the screen really changes (`_route.screen`); never when the page first opens (`_route.quiet`) and never under an open window. Back to results, or from a program back to its provider page (arrow or the browser's Back), puts the keyboard on the name of the card opened (`_route.tapCard`, kept with the step as `card`; `focusCardOf`). The owner dashboard's and the review page's title lines are now headings (`role="heading"`). The summary pill still goes to the city box.
- **G-1, windows:** found while planning: the calendar entry, Edit child and account windows opened with the keyboard left behind them. A window whose own code doesn't put the keyboard on a field now starts on its title (`openSheet`). Sign up, the date picker and the others are unchanged. Closing returns to the button, or to the screen's heading when that button is gone ("View camp page"). Shift+Tab on the title stays inside.
- **G-2:** with the phone menu open, Tab and Shift+Tab go round the 4 items and the menu button only.
- **G-3:** the tab title follows the screen ("Camp results · PopCamps", "Camp Sealth · PopCamps", "My calendar", "Saved camps", "My family", "For camp owners", "Add my camp", "Change my camp’s info", "Camp owner login", "Privacy policy", "Terms and conditions", "Camp not listed", "Review edits", "Camp dashboard"); home keeps its title (`screenTitle`, set in `routeSettle`). Never a child's or person's name. Google Analytics page views carry these titles (P: fine).
- **G-4:** the results have a heading "Camp results", hidden from sight (`.sr`).
- **G-5:** "Skip to content", the first Tab stop: a button (no "#" address), above the screen until the keyboard reaches it, then top left in the white button look; Enter goes to the screen's heading.
- **G-6:** with WCAG text spacing at 320 px the calendar entry's dates and the results summary wrap instead of "…" (every date field: only one whose text didn't fit changes). Without extra spacing the 320 px summary was already cut ("All of Washington · Any a…"); it now shows whole on two lines; "Any age" / "Age 7" never split (no-break space). 390 px unchanged.
- **"Sign up / Log in" at 320 px:** below 360 px only, the button's side padding 15 → 10 px, the bar's left padding 20 → 12 px and gap 12 → 8 px. Whole at 320 in the test kit; nothing changes from 360 px. **Live: still cut at 320 px** (see the live check below).
- **New style lines (approved):** the skip button's place; the narrow top bar; "no ring on a heading the page moves to" widened from the owner page to every such heading (so "Thanks." on the owner page has no ring either).
- **Tests:** new `tests-site/session39-a11y.test.mjs` (18; on the page before, 16 fail and the 2 "nothing changes" checks pass). `page.mjs`: Session 39 helpers (`a11y`). Changed on purpose: `logo.tabTo` presses Tab twice (the first stop is now "Skip to content"; 3 `session26-logo` tests), `summaryPill` reads the no-break space as a space. Full suite: 655 pass, 0 fail (637 before). Seen once in a full run, not again: `session38-directory` "Overlap: nothing changes when the afternoon hours are 2027 hours" timed out opening the add window; that file passed 3 of 3 alone and the next full run passed.
- **Plan, diffs and screenshots:** `~/Documents/popcamps-backups/2026-12-17/session39-plan/` and `~/Documents/popcamps-backups/2026-12-17/session39-build/`.
- **Live check (Dec 17, read-only, signed out, analytics blocked, nothing written to Supabase):** popcamps.one served the new page at the first load; 959 camps loaded; the pinned Supabase file (supabase-js 2.120.0) loaded with 200; no script errors, no failed requests, no writes to Supabase. The first Tab is "Skip to content", top left on screen (back above the screen after the next Tab). Opening Seattle Mountaineers – Summer Camps (508) from a Seattle search: tab title "Seattle Mountaineers – Summer Camps · PopCamps", the keyboard on its heading, no ring; Back: "Camp results · PopCamps", the keyboard on that card. The calendar entry window (a made-up child and entry in the page's memory only, closed with Escape, nothing saved) opens with the keyboard on its title, no ring. At 320 px the results summary shows whole ("Seattle · Age 7" / "Jun 21 – Aug 27, 2027"; no filters: "All of Washington · Any age" / "Any dates").
- **Open (closed by Session 39a, Dec 18): "Sign up / Log in" at 320 px is still cut on the live site** ("Sign up / Log…"). With the site's font (Plus Jakarta Sans) the words are 101.45 px wide and the button has 100.17 px inside its padding: 1.3 px short. Whole from 330 px. The test kit doesn't load Google fonts (`PAGE_TAGS` in `harness.mjs`), so its fallback font is narrower and the 320 px test passed. Not changed: a fix (e.g. a slightly smaller side padding below 330 px, and a test that loads the real font) needs a plan and P's yes. Screenshots `live-top-bar-320.png` / `-390.png`, probe `probe-top-bar-320.mjs`.
- Script and output: `~/Documents/popcamps-backups/2026-12-17/session39-merge/` (also `full-suite-main-output.txt`).
- **After the merge:** P's short VoiceOver check on an iPhone.

## Session 39a: "Sign up / Log in" whole at 320–329 px with the real font; the test kit uses the real font – Dec 18, 2026
Branch `build1-session39a-font` (from `main` a31408f), commit b2235b6. **Merged into main in 93c1166 (merge commit) and pushed on Dec 18**, after P's review; full suite on main 656 pass, 0 fail. No database change. Plan approved by P on Dec 18: 8 px padding below 330 px, the real-font test kit, and the `familyLoaded()` wait in Sessions 18, 35 and 38.

- **Why:** the Session 39 live check found "Sign up / Log…" at 320 px. With Plus Jakarta Sans (600, 14 px) the words are 101.45 px; the button had 1.28 px too little at 320 px (0.28 at 321). The test kit stopped Google Fonts, so it measured a narrower fallback font and passed.
- **Page (one line):** `@media(max-width:329px){.nav-account{padding:0 8px;}}`, the button's side padding 10 → 8 px below 330 px only. Whole from 320 px with 2.72 px to spare (9 px would leave 0.72, too thin for Safari). Nothing changes from 330 px (checked at 330, 359, 360, 390).
- **Test kit with the real font:** `tests-site/fonts/` holds the stylesheet Google gives for the page's font link, its 4 font files (59 KB) and `OFL.txt` (SIL Open Font License 1.1). `harness.mjs` answers those addresses from there and waits for `document.fonts.ready` after each load; Google Fonts is no longer an "allowed to be stopped" address, so a font the kit lacks fails every test. New kit test in `harness.test.mjs`: the page links Plus Jakarta Sans and uses it as `--font`; weights 400, 600, 700 loaded; no font address stopped.
- **Changed on purpose:** `session39-a11y` top bar test checks 320, 321, 325, 329, 330, 359, 360, 390 and expects 8 px below 330, 10 px to 359, 15 px from 360.
- **Test-timing races (tests only):** tapping "Add to my calendar" or reading the children right after a page opens, before the family has loaded, gets the site's (correct) "Your calendar is still loading". New `page.mjs` helper `familyLoaded()` (waits for `familyStatus() === 'ready'`), used in Session 35's and Session 38's `maya` setup and after Session 18's reload ("a child saved earlier with age ?"). Session 38's was the "Overlap … afternoon hours" timeout seen once in Session 39. Not added to every page load: Session 34 and flow tests check "still loading" on purpose.
- **Real font, every other test:** on today's page all 19 tests that use 320 px pass except the top bar test; no other test changed.
- **Tests:** full suite 656 pass, 0 fail, twice (655 before + the kit font test). The changed tests on the page before: only the top bar test fails. Plan diff vs build diff: no difference (page, tests and the 6 font files). Screenshots at 320/330/390 px equal the plan's.
- **Plan, diffs and screenshots:** `~/Documents/popcamps-backups/2026-12-17/session39a-plan/` and `~/Documents/popcamps-backups/2026-12-18/session39a-build/`.
- **Live check (Dec 18, read-only, signed out, analytics blocked, nothing written to Supabase):** popcamps.one served the new page at the 3rd load (~1 min after the push); 959 camps loaded; the pinned Supabase file (supabase-js 2.120.0) loaded with 200; no script errors, no failed requests, no writes to Supabase. The live font is Plus Jakarta Sans, the same Google file (v12) as the kit's copy. "Sign up / Log in" whole at all three widths: 320 px (8 px padding, button 117.45 px), 330 px (10 px, 121.45), 390 px (15 px, 131.45); text 101.45 px; nothing wider than the screen. The Session 39 "Open" item (cut at 320 px) is closed. Script, output and screenshots `live-top-bar-320/330/390.png`: `~/Documents/popcamps-backups/2026-12-18/session39a-merge/`.

## Session 40: speed and sharing (H-1 to H-10), the Day camp icons, the 404 page – Dec 18, 2026
Branch `build1-session40-sharing` (from `main` a2fb209), commits 08abeb3 and 966614f (the sharing picture). **Merged into main in c29f1d0 (merge commit) and pushed on Dec 18 (~11:19 PT)**, after P's review; full suite on main 678 pass, 0 fail. No database change. Plan approved by P on Dec 18 with these answers: (1) icon "A · Day camp" for the iPhone home screen **and** the browser tab (old `favicon.svg` kept, checked at 16, 32 and 64 px); (2) wait for the sharing picture, release everything together; (3) remove the old `og-image.png`, a copy kept; (4) keep the legal pages' "Last updated December 13, 2026"; (5) the 404 text, the meta description and the picture description as drafted.

- **H-1:** `og:site_name`; `og:image` / `twitter:image` → `https://popcamps.one/og-image-2027.png` (a new name, so apps fetch it fresh) with `og:image:width` 1200, `og:image:height` 630, `og:image:alt` and `twitter:image:alt` "PopCamps: find your kid's summer camp across Washington State"; `<link rel="apple-touch-icon" href="/apple-touch-icon.png">`.
- **Icons (P's answer 1):** `apple-touch-icon.png`: the full Day camp scene, 180 × 180, square corners, no transparency (5,289 bytes). `favicon.svg`: the board's simplified Day camp (mint sky, mountain, meadow, deep green P, rounded 14). Checked at 16, 32, 64 px: the P reads at every size; at 16 px only the meadow strip and a faint mountain are left of the scene, and on a white or light-grey tab the mint is softer than the old dark square (`session40-build/favicon-check/`).
- **H-1-PIC (done, Dec 18):** the picture designed by P's reviewer and approved by P is in as `og-image-2027.png`: PNG, 1200 × 630, 196,291 bytes, SHA-256 `b5dcb6e1450b610661856bdbf081f056cbe727717b44773a5e3a22776e5af136` (the same as the copy in `~/Documents/popcamps-backups/2026-12-18/session40-build/og-image-2027.png`). The test "H-1-PIC" passes; its "PLACEHOLDER" wording was removed.
- **H-2:** the Supabase `<script>` (unchanged, with its fingerprint) and its comment are just before the main script. Real-browser check: jsdelivr answered 200, the fingerprint was accepted, the client was created, no integrity error (Analytics and the database blocked).
- **H-3:** camp rows 1–1,000 and 1,001–2,000 are asked for together (each asked once: a Supabase query sends a request each time it is awaited); answers read in order; page 3 onward one after the other.
- **H-4:** `#pages{flex:1;min-height:100vh;}`: while camps load, the footer starts at 930 px (was 503 px at 320, 545 at 390, on an 844 px screen). Short screens have the footer one scroll down.
- **H-5:** meta description 140 characters, ending "on PopCamps."; `og:url` with the slash; one `WebSite` block ("Washington state summer camp directory for kids…"), no `potentialAction`, no `LocalBusiness`.
- **H-6:** the opt-out link reads "Google's opt-out browser add-on" (same address). The date stays Dec 13 (P's answer 4).
- **H-7:** the results summary has no `aria-label`; a hidden ", change search" follows its words. Its name: "All of Washington · Any age Any dates , change search".
- **H-8:** `PopCamps.mp4` (5,790,436 bytes, SHA-256 be24ea9c…e514) removed. **Removed with P's yes:** `og-image.png` (5,049,836 bytes, SHA-256 394ce1a4…2554) and the old `favicon.svg` replaced (240 bytes, SHA-256 5bf13e4e…aecb). Copies of all three, checked identical before the change: `~/Documents/popcamps-backups/2026-12-18/session40-removed/`; also in git history (9025cbb, 549a0af, a2fb209).
- **H-9:** `404.html` (the one exception to the single-file rule, line in `CLAUDE.md`): logo, "This page isn’t on PopCamps", "Search camps"; no script, no analytics, `noindex`; only copies of `index.html`'s styles (a test checks they stay equal).
- **H-10:** `sitemap.xml` `lastmod` 2026-12-18 (to be moved to the push day if later).
- **Tests:** new `tests-site/session40-sharing.test.mjs` (22: the plan's 17, with the width and row-count cases as their own tests). On today's main 18 fail, 4 pass (the "nothing changes" checks: the page loads; 1,220 and 2,220 rows all listed; the load error). `harness.mjs`: an address that isn't a file gets `404.html` with status 404 (as GitHub Pages); `axName` (name from Chrome's accessibility tree). `page.mjs`: Session 40 helpers (`s40`), `axName`, `goUrl`, `origin`; `summaryPill` and `summaryCut` read only the summary's visible children (planned). Changed on purpose: `session26-logo` "the tab icon" (now the Day camp icon; P's answer 1). Full suite: 678 tests, 677 pass, 1 fail (H-1-PIC, on purpose) before the picture; 678 pass, 0 fail with it, on the branch (966614f) and on main (c29f1d0).
- **Plan, build, diffs and screenshots:** `~/Documents/popcamps-backups/2026-12-18/session40-plan/` and `~/Documents/popcamps-backups/2026-12-18/session40-build/` (screens equal the plan's, pixel for pixel).
- **Live check (Dec 18, ~11:20 PT, read-only, signed out, analytics blocked, nothing written to Supabase):** popcamps.one served the new page ~1 min after the push; the live `index.html`, `og-image-2027.png`, `apple-touch-icon.png`, `favicon.svg`, `sitemap.xml` and the 404 page are byte-identical to main's. `og-image-2027.png`: 200, image/png, 196,291 bytes, SHA-256 b5dcb6e1…6af136 (as approved); `apple-touch-icon.png` 200 image/png 5,289 bytes; `favicon.svg` 200 image/svg+xml. 959 camps loaded; the pinned Supabase file (supabase-js 2.120.0) 200, after the page, its fingerprint accepted (no integrity error, `createClient` there); no script errors, no failed requests, no writes to Supabase. Footer starts below the first screen (1,277 px at 320, 1,205 at 390, screen 844). `popcamps.one/anything-wrong`: status 404, "Page not found · PopCamps", `noindex`, no script; "Search camps" goes to https://popcamps.one/ and the camps load. `PopCamps.mp4` and `og-image.png`: 404 (one passing 503 for `og-image.png`, then 404 three times). Script, output and screenshots `live-home-320/390.png`, `live-404-320/390.png`: `~/Documents/popcamps-backups/2026-12-18/session40-merge/`.
- **Still open (on a phone, by P):** previews in iMessage / WhatsApp (apps may show the old picture until their cache refreshes) and "Add to Home Screen" on an iPhone.

## Data fixes – Dec 19, 2026
Database only; no change to the site or the tests. P's reviewer checked each fix against the live site and the camps' own pages, then ran the SQL in the Supabase SQL editor after P's yes (~15:10 PT). 12 camps changed, 14 changes in all (7 camps at ~15:10, the 3 STS descriptions at ~15:20, 4 St. Thomas minimum ages at ~15:22), none added or removed.

- **A-2, Edgeworks ages (484, 485, 486):** all three stored ages 10–9 (backwards). Now 484 Bellevue 6–18, 485 Seattle 6–18, 486 Tacoma 6–15. The Edgeworks pages state New Rockers 6–9, Adventure Rock 1 8–12, Adventure Rock 2 9–13, Adventure Rock 3 10–15, and Team + Club "10+" (no top age). P chose to keep 18 for Bellevue and Seattle, matching the existing Team + Club value 10–18. Tacoma has no Team + Club camp, so 6–15 is fully stated on its page. Tacoma showed "10–9" to parents because it has no programs under it on PopCamps; adding its 4 programs is left until after Jan 18, 2027.
- **E-4, old 2026 dates in descriptions (Renton):** Renton Civic Theatre 1354, 1355, 1356, 1357: removed only the sentence "Performance on July N at 6pm."
- **E-4, STS 1863, 1864, 1865 (done, ~15:20 PT, after P's yes):** removed only the 2026 dates (in 1863 also the "Three weeks" and "Week 1/2/3" wording around them); camp names, grades and other wording kept. St. Thomas School's page has no 2027 camp list yet (its button still says "Sign up for our 2026 summer camps"); the camp names and instructor are last summer's and may change, so the sweep should recheck when the 2027 list is posted. Records: `sts-descriptions-2026-12-19.sql` (SHA-256 a946d1616ab2e382a3f6fd5d776ccd78be2b24011529fd39f5b449ff81fce1ff), `undo-sts-descriptions-2026-12-19.sql` (not run), `sts-descriptions-2026-12-19-results.txt`, same folder. Live check: all 1,126 rows (cards and programs) load; none has a June–August date in its description. E-4 is closed.
- **A-8, camp 186 Snohomish Valley Golf Center:** link kept as is. The booking account's session pages name Snohomish Valley Golf Center as the facility and Patrick Ackerman (PGA Head Professional) as contact; ages 6–10 and 10–16 match. Only 2026 dates are posted, no 2027 dates yet. P confirmed. This closes the last flagged link from A-8.
- **Records:** `~/Documents/popcamps-backups/2026-12-19/sql/`: `data-fixes-2026-12-19.sql` (SHA-256 cc423ef589f19d20eae9d338953020528a11d20287a29c5e850f9494ec2d017d), `undo-data-fixes-2026-12-19.sql` (not run), `data-fixes-2026-12-19-results.txt`.
- **Live check after the run:** 959 camps load (921 standard + 38 providers; 1,126 rows with the 167 programs); no camp has min age above max age.
- **For the next sweeps:**
  - Edgeworks (all 3 locations): "Summer 2027 – Registration opens Monday, January 18th". No 2027 days on the booking calendars yet. Re-check on or after Jan 18, 2027.
  - Edgeworks Seattle's Summer 2027 list shows 4 camps; Team + Club (camp 429) is not on it, though its page still exists. Do not remove camp 429. Re-check after Jan 18, 2027.
  - St. Thomas School (1859, 1862, 1864, 1865): minimum age changed from 3 to 4 (~15:22 PT, after P's yes). Source: the camps page says "ages 4 through 14"; the policies page says prekindergarten campers "must be 4 years old by the first day of the camp". Records: `sts-ages-2026-12-19.sql`, `undo-sts-ages-2026-12-19.sql` (not run), `sts-ages-2026-12-19-results.txt`, same folder.

## Session 41-fix: "Last summer's dates (2026)" rows wrap – Dec 21, 2026
Branch `build1-session41fix-last-summer` (from `main` 934c82a), commit 92e5263. **Merged into main in 483a633 (merge commit) and pushed on Dec 21**, after P's yes. No database change.

- **Found in the 41a review:** a long row of "Last summer's dates (2026)" ran past the list's edge and was cut off without "…" (camp 126 Week 9: "…Epic Showcase / Collaborat"). The live app did the same; the generated pages matched it. Site-wide before the fix: 165 listings with cut text at 320 px, 134 at 390 px, 21 at 1,280 px; the longest (camp 46) ran ~2,000 px past the edge.
- **Cause:** `.rows .r b{flex:none}` plus the row's inline `max-width:none`, inside `.rows{overflow:hidden}`.
- **Change (one line, `index.html` 2717):** the row's `<b>` style `max-width:none;font-size:15px` → `flex:1;min-width:0;max-width:none;font-size:15px;overflow-wrap:break-word`. No shared rule changed: 2027 session rows, week rows, cards and tiles untouched.
- **Tests:** new `tests-site/session41fix-last-summer.test.mjs` (3: at 320, 390, 1,280 px every line of every row stays inside the list, every word shown, a short row is one line, a long row wraps on a phone; one long word without spaces breaks too). Before the fix 3 fail, after 3 pass. `page.mjs`: helper `s41fix`. Full suite 681 pass, 0 fail. After the fix: no cut text in any of the 1,126 listings at 320, 390 or 1,280 px.
- **Live check (Dec 21, read-only, signed out, analytics blocked):** popcamps.one served the change ~1 min after the push; camp 126 at 390 and 320 px: Week 9 on two lines, every row inside the list, no page errors.
- **Plan, build, live check:** `~/Documents/popcamps-backups/2026-12-21/session41-fix-plan/`, `session41-fix-build/`, `session41-fix-merge/`.

## Session 41a/41b: pages for search engines and AI tools, Kirkland pilot live – Dec 21, 2026
Branch `build1-session41a-pages` (from `main` 934c82a): cad02e2 (41a: generator, Kirkland pages, tests), 5320180 (main with 41-fix brought in), 51559b1 (Kirkland pages regenerated with 41-fix), then the 41b commit (sitemap home date, `CLAUDE.md`, this entry). Merged into main (merge commit) and pushed on Dec 21, after P's yes. No database change (the generator only reads, with the public key). Plan: `~/Documents/popcamps-backups/2026-12-21/session41-plan/PLAN.md`, approved with P's answers of Dec 21.

- **P's answers:** city page from 5 listings; for the first month ask P each week before pushing a refresh (one line: what changed, then P's yes), to be revisited after a few clean weeks; a removed camp gets "This camp isn't listed anymore" with `noindex`, asked camp by camp; same Google Analytics tag and "visit camp website" event as the home page; the registration line always shows the year on these pages; "Camps by city" footer link in 41c; `CLAUDE.md` wording approved without the push-without-asking sentence; Kirkland pilot; 1919 and 1920 out of the sitemap with `noindex`; ages in the titles of same-name camps (PopRox, eXit SPACE).
- **Generator (`site-pages/`, no packages):** `engine.mjs` runs `index.html`'s own script in Node (`node:vm`, a stand-in page) so the pages use the app's own wording and rules; `build.mjs` writes the pages; `generate.mjs` reads the database (public key, exact counts) and writes files. `pages.json` ties each camp id to its address forever, with a fingerprint and the date its facts last changed (the page date and sitemap `lastmod` move only then). Same-name clashes get the camp id (1462/1463, 1476–1478). `static/pages.css` = `index.html`'s styles unchanged plus link versions of the menu buttons. `_config.yml` excludes `site-pages/`.
- **Live (Kirkland):** 89 camp pages, `/summer-camps/kirkland/` (86 listings, 15 with 2027 dates, soonest first, as the app's Kirkland search), `/summer-camps/` (all cities); 91 pages + the home page in `sitemap.xml`; home `lastmod` 2026-12-21. Links to camps without a page open the app.
- **Tests:** new `tests-site/session41-pages.test.mjs` (19): every sample listing compared with the app in Chrome, the city page with the app's city search, labels, titles/descriptions/canonical/structured data, slugs, dates, every safety stop, removed camps, the pilot, the command, no JavaScript, 320/390/1,280 px and accessibility, the phone menu, "Add to my calendar", and the pages in the repo. `harness.mjs` serves the page folders; `session40-sharing` H-10 now allows the generated addresses after the home page. Full suite on 51559b1: 700 pass, 0 fail (P's reviewer: same). Outside the suite, with live data: all 1,126 listings and 32 future city pages equal to the app in Chrome.
- **Records:** `~/Documents/popcamps-backups/2026-12-21/session41a-build/`, `session41a-fix/`, `session41b-prep/`, `session41b-merge/`.
- **Next (41c):** all cities (about 1,159 pages), footer link "Camps by city", `/sweep` step 11b, live check.

## New camp scout – Dec 21, 2026
Database only; no change to the site, the tests or the generated pages. Research by Claude Code in `~/Documents/popcamps-sweep/`; SQL run in the Supabase SQL editor by P's reviewer after P's yes (~15:40 PT).

- **Tracker:** Claude Sheet "PopCamps new camp scout" (https://claude.ai/artifact/T7XjZ71jHsLcvgbzMxgzmL), three tabs:
  - **Candidates:** 46 providers not on PopCamps.
  - **Cities to scout:** 28 areas, 11 first-passed.
  - **How it works** (the repeatable 8 steps): find, check, pick a batch, research by Claude Code with the sweep's page reader and saved proof, review, P approves line by line, `listing.mjs --plan` builds the SQL + undo, run after P's yes.
- **Batch 2026-12-22-a (10 parks departments):** research files in `~/Documents/popcamps-backups/2026-12-22/scout/`, SQL in `~/Documents/popcamps-backups/2026-12-22/sql/`: `listing-batch-2026-12-22-a.sql` (SHA-256 308dcc6abcb992cec37f06e8e206d79c1e02b42ab4d5e194a1e4de0ce3bc047c), all 5 checks ok; `undo-listing-batch-2026-12-22-a.sql` (not run); results in `listing-batch-2026-12-22-a-results.txt`.
- **Added (live):**
  - 1936 Federal Way Community Center – Summer Camps (provider), with its programs 1937 K–8th Summer Camp, 1938 Fireflies Preschool Camp, 1939 Teen Leaders-in-Training Camp (DCIT).
  - 1940 Yakima Parks & Recreation – Summer Sports Day Camp.
  - All five: 2027 "not posted".
- **Live check after the run:** 1,131 rows, 961 cards, no camp with backwards ages (min above max).
- **Not added:**
  - Vancouver: partner companies only.
  - Auburn: no summer camps posted yet; recheck in spring.
- **Waiting for spring / check by hand:**
  - Metro Parks Tacoma, Spokane Parks, Everett Parks, Pierce County Parks: their sites refuse the sweep's robot (never worked around).
  - Spokane Valley: details behind a catalog tab.
  - Bellingham: details only in a 56.7 MB PDF.
  - Outside companies in city catalogs (Skyhawks, Journey to STEAM etc.): left for later.
- **For the next page refresh:** the 5 new listings get static pages (asked of P as usual). Federal Way's page says registration opens March 9, 2027, for the weekly sweep to propose.

### Batch 2026-12-22-b (10 camps)
- **Files:** research in `~/Documents/popcamps-backups/2026-12-22/scout-b/`, SQL in `~/Documents/popcamps-backups/2026-12-22/sql/`: `listing-batch-2026-12-22-b.sql` (SHA-256 58de96e0c4aac0bddcbd8c770a94b986a66f7b7bed2689051fbe7161044d518f), run by P's reviewer after P's yes (~19:55 PT), all 6 checks ok; `undo-listing-batch-2026-12-22-b.sql` (not run); results in `listing-batch-2026-12-22-b-results.txt`.
- **Added (live):**
  - 1941 Mt. Spokane Summer Day Camps (Mead).
  - 1942 Camp Gifford (Loon Lake, overnight).
  - 1943 YMCA Camp Dudley (Naches, overnight, hours "Overnight").
  - 1944 Yakima Area Arboretum – Nature Day Camp (Yakima).
  - 1945 Wild Whatcom – Summer Camps and 1946 Wild Whatcom – Preschool Summer Camps (Bellingham).
  - All six: 2027 "not posted". Wild Whatcom and Camp Dudley have 2027 dates posted, for the weekly sweep to propose.
- **Live check after the run:** 1,137 rows, 967 cards, no camp with backwards ages (min above max).
- **Not added / later:**
  - Craven Farm and Pasado's: recheck in spring.
  - Gonzaga Camp Foley and Charles Wright Academy: their sites refuse the sweep's robot (never worked around); check by hand.
  - Vancouver Lake Crew: no official website found.
- **Supabase note for future batches:** the SQL editor showed a false "creates a table without RLS … 1st" warning, triggered by the text "1st–7th grade" inside a description. The batch has no create/alter/drop/grant/policy. "Run without RLS" runs it as written; never choose "Run and enable RLS" for such a warning. A read-only check right after confirmed RLS on for all 10 tables, 10 tables, 18 policies, 0 public views, 0 SECURITY DEFINER functions.

### Batch 2026-12-22-c (9 camps)
- **Files:** research in `~/Documents/popcamps-backups/2026-12-22/scout-c/`, SQL in `~/Documents/popcamps-backups/2026-12-22/sql/`: `listing-batch-2026-12-22-c.sql` (SHA-256 71b606e811666990cec5e3f4d3991aef0aba36ed29aec8bcd3fb880b0ff8d34d), run by P's reviewer after P's yes (Dec 22, ~14:20 PT), all 12 checks ok (1958 confirmed by a separate read-only check); `undo-listing-batch-2026-12-22-c.sql` (not run); results in `listing-batch-2026-12-22-c-results.txt`.
- **Added (live):**
  - 1947 CBRC Health & Fitness – Kid's Camp (Richland).
  - 1948 VITAL Climbing Gym – Summer Camp (Bellingham).
  - 1949 Gabriel's Art Kids – Summer Camp (provider), with its programs 1950 Little Sprouts, 1951 Budding Artists, 1952 Art & Play, 1953 Ceramics Camp, 1954 Outdoor Art Camp (Bellingham).
  - 1955 Seattle Botanic Gardens – Summer Camp (provider, formerly UW Botanic Gardens), with its programs 1956 Fir Camp, 1957 Cedar Camp, 1958 Hemlock Camp (Seattle; the page's own "typically" ages).
  - All 2027 "not posted" (the two providers have no season row of their own). Seattle Botanic Gardens has 2027 dates posted and its lottery closes Jan 6, 2027, 4pm, for the weekly sweep to propose.
- **Live check after the run:** 1,149 rows, 971 cards, no camp with backwards ages (min above max).
- **Not added / later:**
  - Tacoma Youth Symphony: already listed as TYSA (1573–1578); missed on Dec 21 because of the abbreviation.
  - WSU Tri-Cities: camp page gone.
  - Bellingham Arts Academy for Youth: read the other 10 summer course pages first.
  - Academy of Children's Theatre: wait for a 2027 summer list with ages.
  - Mid-Columbia Gymnastics and The Neighborhood Playhouse: check by hand.
- **Security check right after:** RLS on for all 10 tables, 10 tables, 18 policies, 0 public views, 0 SECURITY DEFINER functions. No Supabase warning this time.

### Batch 2026-12-24-d (16 candidates)
- **Files:** research in `~/Documents/popcamps-backups/2026-12-24/scout-d/`, SQL in `~/Documents/popcamps-backups/2026-12-24/sql/`: `listing-batch-2026-12-24-d.sql` (SHA-256 915938de549e8ef61ec18a2b18e32524112517547ff038dc33979c0c4e96340c), run by P's reviewer after P's yes (Dec 24, ~21:32 PT), all checks ok (1970–1972 confirmed by a separate read-only check); `undo-listing-batch-2026-12-24-d.sql` (not run); results in `listing-batch-2026-12-24-d-results.txt`.
- **Added (live):**
  - 1959 YMCA of Greater Seattle – South King County Day Camps (provider), with its programs 1960 Camp Kilworth Outdoor Day Camp (Federal Way), 1961 Auburn Valley Y Outdoor Day Camp (Auburn), 1962 Kent Y Day Camps (Kent).
  - 1963 Wild Horizons Adventure Camp (KEEN, Ellensburg; not overnight, the description says two of the six sessions include two nights of camping).
  - 1964 YMCA of the Greater Tri-Cities – Summer Day Camp (Kennewick).
  - 1965 Boys & Girls Clubs of Benton and Franklin Counties – Pasco School Sites (Pasco) and 1966 – Richland and West Richland School Sites (Richland).
  - 1967 Boys & Girls Clubs of Spokane County – Summer Day Camp (provider), with its programs 1968 Lisa Stiles-Gyllenhammer Club (Spokane), 1969 The Club at Keystone and 1970 Ness Elementary Club (Spokane Valley).
  - 1971 UW Youth & Teen Programs – Summer Courses (Seattle).
  - 1972 Alpengirl – Washington Adventures (SeaTac, where its trips meet; overnight).
  - All 2027 "not posted" (the two providers have no season row of their own). Wild Horizons and Alpengirl have 2027 dates posted, for the weekly sweep to propose; so does Pond to Pines (173).
- **P's decisions:** Benton & Franklin's three drop-in clubhouses (Kennewick, Pasco, Prosser) are left out; long days are stored as the pages state them.
- **Live check after the run:** 1,163 rows, 979 cards, no camp with backwards ages (min above max).
- **Not added / later:**
  - Boys & Girls Clubs of King County: recheck in January.
  - Kennewick Parks: after January 4. Whatcom Family YMCA's other camps: mid-January (Sports & Swim is already listed, 229). Boys & Girls Club of Bellevue: late January.
  - Skyhawks, i9 Sports, Clark County Family YMCA and Pasco Parks: check by hand, look again in spring.
  - Camp TechWise and TechSmart: no camps found.
- **Security check right after:** RLS on for all 11 tables, 11 tables, 19 policies, 0 public views, 0 SECURITY DEFINER functions. No Supabase warning.
- **Pacific Science Center (camp 6), proposal only, nothing changed:** split into a provider card and one program per site, `scout-d/PSC-PROPOSAL.md`. Read-only counts (Dec 24): 0 saved; 1 account has camp 6 on its calendar (1 entry with its own dates, not tied to a session). **The split must keep that entry working when camp 6 becomes a provider card.**

### Small fixes 2026-12-24
- **Files:** `~/Documents/popcamps-backups/2026-12-24/sql/`: `small-fixes-2026-12-24.sql` (SHA-256 c7a40fa990382de6f743bc3443f46fefc7a5cb9cb45999cd9ed9e6628700916c), run by P's reviewer after P's yes (Dec 24, ~23:50 PT), all checks ok; `undo-small-fixes-2026-12-24.sql` (not run); results in `small-fixes-2026-12-24-results.txt`.
- **Removed:** camp 1728, Nike Adult Tennis Camp at University of Puget Sound (ages 18+; PopCamps lists kids' camps), with its 2027 season row. Read-only counts first: 0 saved, 0 calendar entries.
- **City:** camp 1853, Russian School of Mathematics (Factoria): "Factoria, WA" → "Bellevue, WA". Name kept.
- **Hours:** 34 camps in `camps.hours`: hyphen between two times → en dash, nothing else changed (one-time exception to DATA_STANDARDS §0, asked for by P).
- **Left as is:** camp 57, Camp Nor'wester, stays "San Juan Islands, WA". Its pages say "Johns Island, WA", which is an island, not a city.
- **Check after (read-only):** 1,162 rows, no hours with a hyphen between times, RLS on for all 11 tables, 19 policies, 0 public views, 0 SECURITY DEFINER functions.
- **Later:** refresh the generated pages of 1379, 1401, 1406 and 1407 and the Kirkland city page, which still show the old hyphens.

### Description batch 2026-12-25: ON HOLD, not run (decided by P, Dec 25, 2026)
- **Not run:** `description-batch-2026-12-25-v2.sql` (694 camps, `camps.description` only) and its undo `undo-description-batch-2026-12-25-v2.sql`, both in `~/Documents/popcamps-backups/2026-12-25/sql/`, were never run on the database. **Do not run them.**
- **Why:** P doesn't want any risk of describing a camp wrongly or too close to a camp's own wording. A check found 77 of the 752 drafts sharing phrases of 8 or more words with the camp's page.
- **For now:** parents rely on each camp's type/subject and the link to the camp's website. Descriptions should come from camp owners through the existing owner forms, which the Terms already cover.
- **Keep as they are:** every file in `~/Documents/popcamps-backups/2026-12-25/descriptions/` and `2026-12-25/sql/`. Do not delete or edit them, including the `OLD-do-not-run-…` files.
- **Later:** revisit with P.

## Session 42 – Own plans in My calendar (Dec 23, 2026)
Branch `build1-session42-own-plans` from `main` (ad06c76): 4b264de. Merged into main in 0a1c619 (merge commit) and pushed on Dec 23, 2026, after P's yes.

- **What:** a parent can add a plan that isn't a camp ("Staying with Grandma") for one or more children. It shows in the week list and All kids. Details in `CLAUDE.md`.
- **Database (live):** new table `user_own_plans`; files and results in `~/Documents/popcamps-backups/2026-12-23/sql/`. Rehearsed offline first (Supabase Postgres 17.11, no network, 34 of 34 checks). Run by P's reviewer after P's yes, ~13:50 PT, all checks ok. Now 11 tables and 19 policies. Undo not run; take the site change back before running it. The Session 33 undo can only run after it.
- **Read-only check with the website key:** the table is there and signed-out visitors are refused (42501).
- **P's decisions:** two own plans are never an overlap; a weekend-only plan leaves its week open; the button is "+ Add my own plan".
- **Privacy:** one line changed and the date (December 23, 2026). Terms unchanged (December 13, 2026).
- **Tests:** new `session42-own-plans.test.mjs` (48). Existing tests: only the Privacy date in `session12`, `session25` and `session29-legal`. Added to the stand-in (`fake-supabase.js`) and the helper (`page.mjs`).
- **Found while testing:** a very long title without spaces pushed the overlap note off the screen; it now wraps.
- **Screenshots (320, 390, 1,280 px):** `~/Documents/popcamps-backups/2026-12-23/session42-build/screens/`.
- **Full suite on main before the push:** 748 pass, 0 fail.
- **Live check (Dec 23, read-only, signed out, analytics blocked, nothing written to Supabase):** the live `index.html` was byte-identical to main ~45 s after the push (SHA-256 d4983669c27f496bc49240d3425d342854a04bf46e0a3e900d1f3cf1cf314e54); 971 cards and 178 programs loaded; no script errors, no failed requests; `user_own_plans` never asked for; no "+ Add my own plan" signed out; Privacy December 23, Terms December 13, 2026; sitemap, 404 page, shared styles, one camp page and the Kirkland page identical to main. Not checked live: adding a plan while signed in (it writes to the database).
- **Removed with P's yes:** 23 empty folders whose names ended in " 2" (22 in `camps/`, `summer-camps/kirkland 2`; made Dec 21, never in git). They had made one `session41-pages` test fail on this Mac.
- **Later:** changing a shared plan for all children at once, adding from an open week, times, repeating plans, the sitemap's home date (next refresh).

## Kirkland pages refresh – Dec 27, 2026
Commit b7e7c26 on `main`, pushed on Dec 27, 2026, after P's yes. 21 files changed, 0 added, 0 deleted, all written by `node site-pages/generate.mjs`. No database change.

- **What changed:** "Dates checked" Dec 17 → Dec 27, 2026 on 14 Trackers Earth program pages; hyphens → en dashes in the hours of 1379, 1401, 1406 and 1407 (their pages and their cards on the Kirkland city page; this does the "Later" item of "Small fixes 2026-12-24"); "last updated" and the hidden `dateModified` → Dec 27 on these 19 pages; their `lastmod` in `sitemap.xml`; dates, fingerprints and the total (1,126 → 1,162 listings) in `site-pages/pages.json`.
- **Nothing removed:** every changed line was compared before the commit; no listing, session or address removed. All 92 sitemap addresses are the same.
- **Live check (Dec 27, ~13:25 PT, read-only):** 4 addresses loaded (200) and were byte-identical to the commit:
  - Trackers Earth – Basecamp Explorers: "Dates checked Dec 27, 2026", last updated Dec 27, 2026.
  - NW Film Camp – Creator Camp (Kirkland): "9am–2:30pm", last updated Dec 27, 2026.
  - Kirkland city page: hours with en dashes, 86 camps, 15 with 2027 dates, last updated Dec 27, 2026.
  - `sitemap.xml`: 92 addresses, 19 dated Dec 27 and 73 dated Dec 21.
- **Not checked live:** the other 16 changed pages (same commit). The test suite was not run.

## Session 41c step 1 – pages for 8 more cities (Dec 28, 2026)
Branch `build1-session41c-step1` from `main` (89bbacf): 9c23722. Merged into main in 09c9af1 (merge commit) and pushed on Dec 28, 2026, ~13:28 PT, after P's yes. No database change; `index.html` unchanged.

- **Plan:** `~/Documents/popcamps-backups/2026-12-28/session41c-plan/PLAN.md`, approved by P: three steps about a week apart; the footer link "Camps by city" waits for step 3.
- **Added:** 234 camp pages and 8 city pages: Bellevue, Issaquah, Puyallup, Mill Creek, Bellingham, Tacoma, Auburn, Naches. The sitemap went from 92 to 334 addresses.
- **The 92 earlier addresses:** all the same. The 89 Kirkland camp pages are byte-identical; the Kirkland city page gained a "Nearby cities" link to Bellevue; "Summer camps by city" lists the 9 cities.
- **Tests:** new `session41c-cities.test.mjs` (4) and `published-addresses.json` (the 92 addresses, which must never change). Full suite before the push: 752 pass, 0 fail. Pages compared with the app: 323 listings and 9 cities, 0 differences.
- **Live check (Dec 28, read-only, signed out, analytics blocked):** 334 sitemap addresses; 346 of 346 files byte-identical to the commit; 8 city pages and 10 camp pages good in 54 of 54 views (phone with JavaScript on and off, desktop); home, search, calendar, log-in window and "Add to my calendar" work; no script errors, failed requests or database writes. Not checked: anything signed in.
- **New rules in `CLAUDE.md`:** the full test suite before every push of generated pages (89bbacf); commit only named files.
- **Milton, WA:** no page, because PopCamps has no camp there. Noted for the next new-camp scout in `popcamps-sweep/listing-followups.md`.
- **Found after the push:** 162 untracked copies with " 2" in their names, all identical to their originals, never in git. Most likely cause: iCloud syncs Documents, and git removed and restored the files while switching branches. All 162 removed on Dec 28, 2026, with P's yes, each compared with its original again right before; none left.
- **Next:** step 2 in about a week, after P looks at Search Console (no manual action or security issue, and no large, growing "Crawled – currently not indexed" group).
- **Results and pictures:** `~/Documents/popcamps-backups/2026-12-28/session41c-step1/`.

## Kirkland pages refresh – Dec 28, 2026
Commit d906fc0 on `main`, pushed after P's yes. 5 files changed, 0 added, 0 deleted. Studio East (45): ages 4–12 → 4–19. Nike Soccer Camp – Kirkland (495): website link → its Kirkland page. Follows the 9 listing fixes run on Dec 28 (`2026-12-28/review/listing-fixes-2026-12-28.sql`); 1624's page was already right, and the other 6 camps have no page yet. Full suite: 752 pass, 0 fail. Live check: 3 pages and the sitemap identical to the commit.

## Pages refresh – Dec 29, 2026
Commit 63f7cb8 on main, pushed after P's yes. 7 files changed, 0 added, 0 deleted: Creative Sprouts (Kirkland) ages 5–11 → 5–12; My World Mandarin North Eastside (Kirkland) and South Eastside (Bellevue) 3–13 → 3½–13; Kirkland and Bellevue city pages, sitemap and pages.json to match. Follows 27 age fixes in the database (2026-12-29/review/age-fixes-2026-12-29.sql). Full suite: 752 pass, 0 fail. Live check: 5 pages and sitemap identical.

## Pages refresh (2) – Dec 29, 2026
Commit c69e22c on main, pushed after P's yes. 6 files changed, 0 added, 0 deleted: camp 278 is now "Camp Invention – Franklin Elementary" (was Sherman; Tacoma) and camp 1746 "Nike Flag Football Camp at Lake Sammamish State Park - Issaquah" (was in Central Park); Tacoma and Issaquah city pages, sitemap and pages.json (total 1,162 → 1,159 listings) to match. Both camps keep their published addresses, which still have the old names. Follows 5 website links and 2 names changed in the database (2026-12-29/review/link-name-fixes-2026-12-29.sql) and camps 90, 1547 and 1658 removed (removals-2026-12-29.sql); the 5 camps with new links (8, 1370, 1371, 1372, 1569) and the 3 removed camps had no generated page. Full suite: 752 pass, 0 fail. Live check: 4 pages and sitemap identical.

## 2027 dates line in the home search card – Dec 29, 2026
On `main`, pushed after P's yes to the screenshots. One line added to `index.html`, just under "Search camps" inside the search card: "2027 dates are still being added as camps announce them." Dark text, 14 px, semi-bold; an inline style only, the `<style>` block is unchanged. Below 900 px it is centered under the button (two lines on a phone); from 900 px it has its own row and ends at the button's right edge. Checked with the test kit's sample data at 320, 390, 768, 899, 900, 1024 and 1280 px: text inside the card, no sideways scroll, no field or button moved. Full suite: 752 pass, 0 fail.

## Session 43 – back arrows lead to the previous screen – Dec 29, 2026
Branch `build1-session43-back-arrows`, merged into main and pushed after P's yes. No database change; the `<style>` block is unchanged.

- **Bug:** from My calendar or Saved camps, the arrows on results, the camp page and the provider page went to home or the results. The phone's Back was right.
- **Fix (`index.html`):** those three arrows now do what the phone's Back does (same child, same scroll) and are named for where they lead. Opened straight from a link: as before. The contact page and the owner thank-you can't loop with the camp page.
- **Tests:** new `session43-back-arrows.test.mjs` (12), helpers in `page.mjs`, the rule in `FLOW_CONTRACT.md`.
- **Known flaky test:** the camp photo test in `session4.test.mjs` ("photos were shown") fails now and then, also on the page before this change. Not fixed.
- **Left as is:** signed out, going back to Saved camps opens the log-in window; after a refresh on results, My calendar opens on the first child; a long program list resets "Show more" and its filters. Not tested on a real iPhone.

## Session 44 – "Already registered?" step: neither button looks chosen – Dec 29, 2026
Branch `build1-session44-registered-step`. In the add-to-calendar sheet, "Not yet, I'll register later" was filled and looked already selected. Both buttons are now white and outlined, with "Tap one to finish adding it to your calendar." under the question. Labels, order and behavior are the same; no database change; the `<style>` block is unchanged. Tests: the new line and matching buttons are checked in `session20-calendar.test.mjs`. Full suite: 763 of 764, then 764 of 764. The "Undo … after 8 seconds" test in `session36-calendar.test.mjs` failed once and passed when repeated.

## Session 45 – the Location chips show the cities of the search – Dec 31, 2026
Branch `build1-session45-city-chips` from `main` (f2a7ad2). No database change; the `<style>` block is unchanged.
Merged into main in 708e6b3 and pushed Dec 31, 2026; undo commit 3360f4b; live page checked.

- **Bug:** after a search for Kenmore with "Include nearby cities", no city chip was highlighted. The box and the chips were two filters, so a city and another city's chip together gave zero camps.
- **Fix (`index.html`):** the highlighted chips are the one list of cities the results use; the box and the checkbox only fill it. A tap changes one city; one turned off stays off. Rules in `tests-site/FLOW_CONTRACT.md`.
- **Also:** Spokane Valley (only programs there) now has a chip and is suggested while typing, in the camp owners' forms too.
- **Compared with the page before, on the same live data (Dec 31, read-only):** 6,642 searches (every city typed, by link and by chip; nearby off and on; age, dates, type, "2027 dates posted"): 6,392 the same camps in the same order, 250 different, all of these kinds: nearby now works for part of a name; Spokane Valley's nearby adds Spokane; the three "Multiple locations" camps (132, 135, 1885) no longer match by accident of letters ("on", "lo").
- **Generated pages:** none changes (347 of 347 identical).
- **Tests:** new `session45-city-chips.test.mjs` (31), helpers in `page.mjs`; no existing test changed. Full suite: 795 pass, 0 fail. Not tested on a real iPhone.
- **Undo (a new commit, never a force push):** the page, tests and `FLOW_CONTRACT.md` are one commit, this log and `CLAUDE.md` another, so only the first is reverted. Rehearsed on a separate copy on Dec 31, 2026.
  1. `git switch main`, then `git pull --ff-only`, then `git status` (nothing uncommitted in tracked files).
  2. `git log --oneline --grep="Session 45 page"` gives the commit's number.
  3. `git revert --no-edit <number>` (makes a new commit).
  4. `git diff --stat <number>~1 HEAD -- index.html` shows nothing if `index.html` hasn't changed since; otherwise only the later changes.
  5. `./tests-site/run.sh`: all pass (764 plus any added since). Then, after P's yes, `git push origin main`.
  6. Links shared meanwhile still open; the page before ignores `off=…`, so a city left out shows again.

## Session 46 – missing neighbors added to "Include nearby cities" – Jan 1, 2027
No database change; the `<style>` block is unchanged.

- **Change (`index.html`, `NEARBY_MORE`, 43 to 47 cities):** Kennewick, Pasco and Richland are each near the other two; Mead and Spokane; Naches and Yakima. All both ways. Of the 108 cities in the lists, only these 7 changed.
- **Generated pages:** none changes because of this. Since Jan 1, `--check` lists 333 files, also with the page before: only the footer's year (© 2026 to © 2027). Not refreshed.
- **Tests:** new `session46-nearby-pairs.test.mjs` (8). The two "D-1" tests in `session37-owners.test.mjs` expected a date in December and failed from Jan 1, also on the page before; one line there now accepts any month. Full suite: 803 pass, 0 fail. Not tested on a real iPhone.
