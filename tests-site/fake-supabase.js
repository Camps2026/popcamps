// In-memory stand-in for the supabase-js library, used only by the tests. It never makes a network request.
// Data survives a page reload through this test page's own localStorage. Like the real library:
//   - a query does nothing until it is awaited (or .then is called);
//   - errors come back as { data: null, error }, they are not thrown;
//   - "own rows" security: a signed-in user sees and changes only their own rows; signed out, none.
//   - the parent tables' rules are the real ones (see SCHEMA).
// Settings (localStorage "__fake_cfg"): { latency, authDelay, campsDelay, schedulesUnique: 'old'|'new', notesColumn: false, campPatch, seasonPatch, fail: { "user_schedules.insert": true | n },
//   seasons, copies, rules, magicLink, photos } (see the camp-owner tables and the photos below)
//   fail: true = always, a number = that many times, "network" = the request itself throws.
(function () {
  var read = function (k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  var write = function (k, v) { localStorage.setItem(k, JSON.stringify(v)); };
  var cfg = function () { return read('__fake_cfg', {}); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  // The parent tables exactly as in popcamps-backups/2026-11-30/schema-user-tables-2026-11-30.txt (live snapshot):
  // column types, NOT NULL, defaults, primary keys, unique rules, foreign keys (all ON DELETE CASCADE) and, per table, the
  // "own rows" policy: ALL, using (auth.uid() = own). auth.users is db.users.
  var now = function () { return new Date().toISOString(); };
  var uuid = function () { return crypto.randomUUID(); };
  var USER_FK = { refs: 'auth.users' };
  var SCHEMA = {
    user_children: { own: 'user_id', pk: ['id'], unique: [], columns: {
      id: { type: 'uuid', notNull: true, def: uuid }, user_id: { type: 'uuid', notNull: true, fk: USER_FK }, name: { type: 'text', notNull: true },
      age: { type: 'text' }, emoji: { type: 'text' }, sort_order: { type: 'integer', def: function () { return 0; } }, created_at: { type: 'timestamptz', def: now } } },
    user_profiles: { own: 'id', pk: ['id'], unique: [], columns: {
      id: { type: 'uuid', notNull: true, fk: USER_FK }, full_name: { type: 'text' }, zip: { type: 'text' }, created_at: { type: 'timestamptz', def: now } } },
    user_saved_camps: { own: 'user_id', pk: ['user_id', 'camp_supabase_id'], unique: [], columns: {
      user_id: { type: 'uuid', notNull: true, fk: USER_FK }, camp_supabase_id: { type: 'integer', notNull: true }, created_at: { type: 'timestamptz', def: now }, camp_name: { type: 'text' } } },
    user_schedules: { own: 'user_id', pk: ['id'], unique: [], columns: {   // unique: see uniqueRules()
      id: { type: 'uuid', notNull: true, def: uuid }, user_id: { type: 'uuid', notNull: true, fk: USER_FK }, child_id: { type: 'uuid', notNull: true, fk: { refs: 'user_children' } },
      camp_supabase_id: { type: 'integer', notNull: true }, registered: { type: 'boolean', def: function () { return false; } }, custom_dates: { type: 'text' }, notes: { type: 'text' }, created_at: { type: 'timestamptz', def: now },
      session_id: { type: 'integer' }, camp_name: { type: 'text' } } },   // Session 35 (session_id: bigint, ON DELETE SET NULL; not modelled)
    // Session 42: as created by session42-2-own-plans-2026-12-23.sql (live since Dec 23, 2026). noAnon: signed-out visitors are refused, not just shown nothing
    user_own_plans: { own: 'user_id', noAnon: true, pk: ['id'], unique: [], columns: {
      id: { type: 'uuid', notNull: true, def: uuid }, user_id: { type: 'uuid', notNull: true, fk: USER_FK }, child_id: { type: 'uuid', notNull: true, fk: { refs: 'user_children', sameParent: 'user_own_plans_child_same_parent_fkey' } },
      title: { type: 'text', notNull: true }, start_date: { type: 'date', notNull: true }, end_date: { type: 'date', notNull: true }, notes: { type: 'text' }, created_at: { type: 'timestamptz', def: now } } }
  };
  // The switch (setting schedulesUnique): 'old' = the rule found live on Nov 30, 2026; 'new' = after schedule-weeks-unique-2026-11-30.sql.
  var SCHEDULES_UNIQUE = {
    old: { name: 'user_schedules_child_id_camp_supabase_id_key', cols: ['child_id', 'camp_supabase_id'] },
    'new': { name: 'user_schedules_child_id_camp_supabase_id_custom_dates_key', cols: ['child_id', 'camp_supabase_id', 'custom_dates'] },
    // 'session35' (the default) = after session35-2-sessions-names-2026-12-15.sql: NULLS NOT DISTINCT, so empty values count as equal
    session35: { name: 'user_schedules_child_camp_dates_session_key', cols: ['child_id', 'camp_supabase_id', 'custom_dates', 'session_id'], nullsEqual: true }
  };
  function uniqueRules(table) {
    var rules = [{ name: table + '_pkey', cols: SCHEMA[table].pk }].concat(SCHEMA[table].unique);
    if (table === 'user_schedules') rules.push(SCHEDULES_UNIQUE[SCHEDULES_UNIQUE[cfg().schedulesUnique] ? cfg().schedulesUnique : 'session35']);
    return rules;
  }
  function columnsOf(table) {   // setting notesColumn: false = the table before "notes" was added (Nov 30, 2026)
    return Object.keys(SCHEMA[table].columns).filter(function (c) { return !(table === 'user_schedules' && c === 'notes' && cfg().notesColumn === false); });
  }
  var TYPES = {
    uuid: function (v) { return typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v); },
    integer: function (v) { return /^-?\d+$/.test(String(v)); },
    'boolean': function (v) { return typeof v === 'boolean' || v === 'true' || v === 'false'; },
    date: function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v)) && !isNaN(Date.parse(v)); },
    text: function () { return true; }, timestamptz: function (v) { return !isNaN(Date.parse(v)); }
  };
  // The database's own limits, live since Dec 13, 2026 (Session 33, session33-2-limits-2026-12-13.sql): [column, rule, most allowed, size].
  // Characters as char_length counts them; bytes as octet_length(value::text). An empty value always passes.
  var chars = function (v) { return Array.from(String(v)).length; }, bytes = function (text) { return new TextEncoder().encode(text).length; };
  var jsonbText = function (v) { return v && typeof v === 'object' ? (Array.isArray(v) ? '[' + v.map(jsonbText).join(', ') + ']' : '{' + Object.keys(v).map(function (k) { return JSON.stringify(k) + ': ' + jsonbText(v[k]); }).join(', ') + '}') : JSON.stringify(v === undefined ? null : v); };
  var LIMITS = {
    user_children: [['name', 'user_children_name_length', 60, chars], ['age', 'user_children_age_length', 10, chars], ['emoji', 'user_children_emoji_length', 20, chars]],
    user_profiles: [['full_name', 'user_profiles_full_name_length', 120, chars], ['zip', 'user_profiles_zip_length', 20, chars]],
    user_schedules: [['notes', 'user_schedules_notes_length', 1200, chars], ['custom_dates', 'user_schedules_custom_dates_length', 30, chars], ['camp_name', 'user_schedules_camp_name_length', 200, chars]],
    user_own_plans: [['title', 'user_own_plans_title_length', 200, chars], ['notes', 'user_own_plans_notes_length', 1200, chars],
      ['title', 'user_own_plans_title_not_blank', 0, function (v) { return String(v).replace(/^ +| +$/g, '') ? 0 : 1; }]],
    user_saved_camps: [['camp_name', 'user_saved_camps_camp_name_length', 200, chars]],
    camp_edit_requests: [['edits', 'camp_edit_requests_edits_size', 60000, function (v) { return bytes(jsonbText(v)); }], ['status', 'camp_edit_requests_status_length', 20, chars],
      ['photos_to_add', 'camp_edit_requests_photos_to_add_size', 2000, function (v) { return bytes('{' + v.join(',') + '}'); }], ['photos_to_remove', 'camp_edit_requests_photos_to_remove_size', 2000, function (v) { return bytes('{' + v.join(',') + '}'); }]]
  };
  function overLimit(table, row) {
    var x = (LIMITS[table] || []).find(function (l) { return row[l[0]] != null && l[3](row[l[0]]) > l[2]; });
    return x ? err('23514', 'new row for relation "' + table + '" violates check constraint "' + x[1] + '"') : null;
  }
  // Checks a row that is about to be stored, in Postgres' order: types, "own rows", NOT NULL, limits, primary key and unique, foreign keys.
  // Returns an error response, or null.
  function refused(d, table, row, uid, existing) {
    var t = SCHEMA[table], cols = Object.keys(t.columns), c, i;
    for (i = 0; i < cols.length; i++) { c = cols[i]; if (row[c] != null && !TYPES[t.columns[c].type](row[c])) return err('22P02', 'invalid input syntax for type ' + t.columns[c].type + ': "' + row[c] + '"'); }
    if (!uid || row[t.own] !== uid) return err('42501', 'new row violates row-level security policy for table "' + table + '"');
    for (i = 0; i < cols.length; i++) { c = cols[i]; if (t.columns[c].notNull && row[c] == null) return err('23502', 'null value in column "' + c + '" of relation "' + table + '" violates not-null constraint'); }
    var over = overLimit(table, row); if (over) return over;
    if (table === 'user_own_plans' && row.end_date < row.start_date) return err('23514', 'new row for relation "user_own_plans" violates check constraint "user_own_plans_dates_order"');
    var rules = uniqueRules(table);
    for (i = 0; i < rules.length; i++) {
      var twin = d.tables[table].some(function (r) { return r !== existing && rules[i].cols.every(function (k) { return rules[i].nullsEqual && r[k] == null && row[k] == null ? true : r[k] != null && row[k] != null && String(r[k]) === String(row[k]); }); });   // empty values never count as equal (except NULLS NOT DISTINCT)
      if (twin) return err('23505', 'duplicate key value violates unique constraint "' + rules[i].name + '"');
    }
    for (i = 0; i < cols.length; i++) {
      c = cols[i]; var fk = t.columns[c].fk; if (!fk || row[c] == null) continue;
      var parents = fk.refs === 'auth.users' ? d.users : d.tables[fk.refs];   // as in Postgres, not limited to own rows
      if (!parents.some(function (p) { return p.id === row[c] && (!fk.sameParent || p.user_id === row.user_id); })) return err('23503', 'insert or update on table "' + table + '" violates foreign key constraint "' + (fk.sameParent || table + '_' + c + '_fkey') + '"');
    }
    // Session 33: the child and the calendar row belong to the same parent
    if (table === 'user_schedules' && !d.tables.user_children.some(function (k) { return k.id === row.child_id && k.user_id === row.user_id; })) return err('23503', 'insert or update on table "user_schedules" violates foreign key constraint "user_schedules_child_same_parent_fkey"');
    return null;
  }
  // ON DELETE CASCADE: everything that pointed at the deleted rows goes too.
  function cascade(d, refs, ids) {
    if (!ids.length) return;
    Object.keys(SCHEMA).forEach(function (table) {
      Object.keys(SCHEMA[table].columns).forEach(function (c) {
        var fk = SCHEMA[table].columns[c].fk; if (!fk || fk.refs !== refs) return;
        var gone = d.tables[table].filter(function (r) { return ids.indexOf(r[c]) >= 0; });
        d.tables[table] = d.tables[table].filter(function (r) { return gone.indexOf(r) < 0; });
        cascade(d, table, gone.map(function (r) { return r.id; }));
      });
    });
  }
  window.__fakeLog = [];
  var err = function (code, message) { return { data: null, error: { code: code, message: message } }; };
  function db() { return read('__fake_db', { users: [], tables: { user_profiles: [], user_children: [], user_schedules: [], user_saved_camps: [], user_own_plans: [] } }); }
  function saveDb(d) { write('__fake_db', d); }
  function session() { return read('__fake_session', null); }
  function shouldFail(key) {
    var c = cfg(), f = c.fail && c.fail[key];
    if (!f) return false;
    if (typeof f === 'number') { c.fail[key] = f - 1; write('__fake_cfg', c); }
    return f;
  }

  function Query(table) { this.t = table; this.op = 'select'; this.filters = []; }
  Query.prototype.insert = function (v) { this.op = 'insert'; this.v = v; return this; };
  Query.prototype.update = function (v) { this.op = 'update'; this.v = v; return this; };
  Query.prototype.delete = function () { this.op = 'delete'; return this; };
  Query.prototype.eq = function (c, v) { this.filters.push([c, v]); return this; };
  Query.prototype.in = function (c, v) { this.filters.push([c, v, 'in']); return this; };
  Query.prototype.order = function (c, o) { this.sort = c; this.desc = !!(o && o.ascending === false); return this; };
  Query.prototype.range = function (a, b) { this.r = [a, b]; return this; };
  Query.prototype.limit = function (n) { this.r = [0, n - 1]; return this; };
  Query.prototype.single = function () { this.one = true; return this; };
  Query.prototype.maybeSingle = function () { this.one = 'maybe'; return this; };
  Query.prototype.select = function (cols) { if (this.op !== 'select') this.returning = true; else this.cols = cols; return this; };
  Query.prototype.then = function (a, b) { return this.run().then(a, b); };   // lazy, as in supabase-js
  Query.prototype.run = async function () {
    var c = cfg(), key = this.t + '.' + this.op;
    window.__fakeLog.push({ key: key, v: this.v, filters: this.filters });
    await wait(this.t === 'camps' ? (c.campsDelay || 0) : (c.latency == null ? 5 : c.latency));
    var f = shouldFail(key);
    if (f === 'network') throw new TypeError('Failed to fetch');
    if (f) return err('XX000', 'simulated failure');
    if (OWNER_TABLES[this.t]) return this.ownerTables(c);
    if (!SCHEMA[this.t]) return err('42P01', 'relation "public.' + this.t + '" does not exist');
    var d = db(), t = this.t, rows = d.tables[t], s = session(), uid = s && s.user.id, own = SCHEMA[t].own, self = this, cols = columnsOf(t), bad, e;
    if (SCHEMA[t].noAnon && !uid) return err('42501', 'permission denied for table ' + t);
    if (this.op === 'insert' || this.op === 'update') {
      bad = [].concat(this.v).reduce(function (a, v) { return a.concat(Object.keys(v)); }, []).find(function (k) { return cols.indexOf(k) < 0; });
      if (bad) return err('PGRST204', "Could not find the '" + bad + "' column of '" + t + "' in the schema cache");
    }
    for (var i = 0; i < this.filters.length; i++) {
      var col = this.filters[i][0], val = this.filters[i][1];
      if (cols.indexOf(col) < 0) return err('42703', 'column ' + t + '.' + col + ' does not exist');
      if (![].concat(val).every(TYPES[SCHEMA[t].columns[col].type])) return err('22P02', 'invalid input syntax for type ' + SCHEMA[t].columns[col].type + ': "' + val + '"');
    }
    var mine = function (r) { return uid && r[own] === uid && self.filters.every(function (x) { return r[x[0]] != null && [].concat(x[1]).some(function (v) { return String(r[x[0]]) === String(v); }); }); };
    var plain = function (r) { var o = {}; cols.forEach(function (k) { o[k] = r[k]; }); return o; };   // without "notes" while the column is not there
    if (this.op === 'insert') {
      var added = [].concat(this.v).map(function (v) {   // one row or a list (Session 31); one refused: none is stored
        var row = {};
        cols.forEach(function (k) { var c = SCHEMA[t].columns[k]; row[k] = v[k] !== undefined ? v[k] : c.def ? c.def() : null; });
        if (!e) e = refused(d, t, row, uid, null);
        rows.push(row); return row;
      });
      if (e) return e;
      saveDb(d);
      return this.returning ? this.finish(added) : { data: null, error: null };
    }
    var hit = rows.filter(mine);
    if (this.op === 'update') {
      for (var j = 0; j < hit.length; j++) {   // one row refused: the whole update is
        var after = Object.assign({}, hit[j], this.v);
        if ((e = refused(d, t, after, uid, hit[j]))) return e;
        Object.assign(hit[j], this.v);
      }
      saveDb(d); return this.returning ? this.finish(hit.map(plain)) : { data: null, error: null };
    }
    if (this.op === 'delete') {
      d.tables[t] = rows.filter(function (r) { return hit.indexOf(r) < 0; });
      cascade(d, t, hit.map(function (r) { return r.id; })); saveDb(d);
      return this.returning ? this.finish(hit.map(plain)) : { data: null, error: null };
    }
    hit = hit.map(plain);
    if (this.sort) hit = hit.slice().sort(function (a, b) { return a[self.sort] > b[self.sort] ? 1 : -1; });
    return this.finish(hit);
  };
  // ---- The listing, the 2027 tables and the camp-owner tables ----
  // Columns as in the live database (Dec 1, 2026). Rules ("policies") as live since owner-rules-2026-12-01.sql ran (Dec 1, 2026):
  //   camps, camp_seasons, camp_sessions: everyone reads. camps: only admins update. camp_seasons, camp_sessions: only admins
  //   insert and update; only admins delete camp_sessions.
  //   camp_edit_requests: a signed-in user inserts rows for themself, only for a camp they own (a camp_owners row); reads their
  //   own; admins read all and are the only ones who update. Since Session 37 (D-5) an inserted request must be 'pending'.
  //   Setting rules: 'before' = the rules before that file (owner-rules-2026-12-01.BEFORE.txt): a camp's owner may also update
  //   its listing, nobody deletes camp_sessions, and a request may name any camp.
  //   camp_owners, site_admins: each user reads only their own rows; nobody writes them from the site (__fakeAdmin does, as P).
  // As in Postgres: rows a rule hides are simply not there for select, update and delete (no error, 0 rows);
  // an insert (or the new version of an updated row) a rule refuses is an error 42501.
  // Settings: seasons: 'on' = the 2027 tables start with seasons.sample.json, 'denied' = they can't be read, otherwise empty.
  //   moreSeasons: { camp_seasons: [...], camp_sessions: [...] } = rows added to the sample (with seasons: 'on').
  // copies: n = the listing n+1 times (copies get new ids and names), for paging. "NOW" in the sample = the moment of the test.
  var int = function (v) { return /^-?\d+$/.test(String(v)); }, num = function (v) { return !isNaN(Number(v)); }, date = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v)); };
  var OWNER_TABLES = {
    camps: { cols: null },   // whatever the sample rows have
    camp_seasons: { cols: { id: int, camp_id: int, season_year: int, status: 0, schedule_note: 0, hours: 0, price_text: 0, registration_status: 0, registration_opens: date, registration_opens_text: 0, registration_url: 0, source_url: 0, last_checked_at: 0, last_changed_at: 0, checked_by: 0, notes: 0, created_at: 0, updated_at: 0 }, notNull: ['camp_id', 'season_year', 'status'] },
    camp_sessions: { cols: { id: int, camp_season_id: int, start_date: date, end_date: date, label: 0, age_min: num, age_max: num, hours: 0, price_text: 0, notes: 0, created_at: 0, updated_at: 0 }, notNull: ['camp_season_id', 'start_date', 'end_date'] },
    camp_edit_requests: { cols: { id: 0, camp_id: int, user_id: 0, status: 0, edits: 0, photos_to_add: 0, photos_to_remove: 0, created_at: 0, reviewed_at: 0 }, notNull: ['camp_id', 'user_id', 'status'] },
    camp_owners: { cols: { user_id: 0, camp_id: int } },
    site_admins: { cols: { user_id: 0 } },
    // Not in the live database yet (planned; see popcamps-sweep/PHOTOS_PLAN.md). Setting photos: 'on' = it exists with
    // photos.sample.json ('all' = and one more photo for every camp without one), 'denied' = it exists but can't be read; otherwise ('missing') it doesn't exist. Any photos setting also turns
    // the site's PHOTOS_ENABLED switch on (harness.mjs); without one the site never asks for camp_photos (as live today). Rules as planned:
    // everyone reads approved photos; a camp's owner also reads their camp's, admins all.
    camp_photos: { cols: { id: int, camp_id: int, storage_path: 0, alt_text: 0, width: int, height: int, sort_order: int, is_cover: 0, status: 0, uploaded_by: 0, created_at: 0 }, notNull: ['camp_id', 'storage_path', 'status'] }
  };
  function isAdmin(d, uid) { return !!uid && (d.tables.site_admins || []).some(function (r) { return r.user_id === uid; }); }
  function owns(d, uid, campId) { return !!uid && (d.tables.camp_owners || []).some(function (r) { return r.user_id === uid && String(r.camp_id) === String(campId); }); }
  // May this user see / change this row? op: select, insert, update, delete
  function allowed(t, op, row, d, uid, c) {
    var admin = isAdmin(d, uid), before = c.rules === 'before';
    if (t === 'camps') return op === 'select' || (op === 'update' && (admin || (before && owns(d, uid, row.id))));
    if (t === 'camp_seasons') return op === 'select' || ((op === 'insert' || op === 'update') && admin);
    if (t === 'camp_sessions') return op === 'select' || ((op === 'insert' || op === 'update') && admin) || (op === 'delete' && admin && !before);
    if (t === 'camp_photos') return op === 'select' && (row.status === 'approved' || admin || owns(d, uid, row.camp_id));
    if (t === 'camp_edit_requests') {
      if (op === 'select') return admin || (!!uid && row.user_id === uid);
      // Session 37 (D-5, session37-2-…sql): a request is sent only as 'pending'. rules: 'beforeD5' = as before that file
      if (op === 'insert') return !!uid && row.user_id === uid && (before || owns(d, uid, row.camp_id)) && (before || c.rules === 'beforeD5' || row.status === 'pending');
      return op === 'update' && admin;
    }
    return op === 'select' && !!uid && row.user_id === uid;   // camp_owners, site_admins
  }
  function campRows(c, d) {
    var base = window.__FAKE_CAMPS || [], all = base.slice();
    for (var k = 1; k <= (c.copies || 0); k++) all = all.concat(base.map(function (x) { return Object.assign({}, x, { id: x.id + 100000 * k, camp_name: x.camp_name + ' ' + (k + 1), parent_camp_id: x.parent_camp_id && x.parent_camp_id + ' ' + (k + 1) }); }));
    var patch = c.campPatch || {}, stored = d.campPatch || {};
    return all.map(function (x) { return Object.assign({}, x, patch[x.id], stored[x.id]); });
  }
  function tableRows(t, c, d) {   // the stored rows (a copy for the camps), or null when the table can't be read
    if (t === 'camps') return campRows(c, d);
    if (t === 'camp_photos') {
      if (c.photos === 'denied') return null;
      if (c.photos !== 'on' && c.photos !== 'all') return undefined;
      if (!d.tables[t]) {
        d.tables[t] = JSON.parse(JSON.stringify(window.__FAKE_PHOTOS || []));
        // 'all': also one approved photo for every camp without a usable one (to compare every card with and without a photo;
        // camps 1 and 3 have only a photo with a bad address, which the site ignores, so they get one too)
        if (c.photos === 'all') campRows(c, d).forEach(function (x) { if (!d.tables[t].some(function (r) { return r.camp_id === x.id && r.status === 'approved' && /^camp-[0-9]+(\/[A-Za-z0-9_-]+)+$/.test(r.storage_path); })) d.tables[t].push({ id: 1000 + d.tables[t].length, camp_id: x.id, storage_path: 'camp-36/hill', alt_text: '', width: 1600, height: 900, sort_order: 0, is_cover: false, status: 'approved', uploaded_by: null, created_at: '2026-11-30T10:00:00Z' }); });
      }
    }
    if (t === 'camp_seasons' || t === 'camp_sessions') {
      if (c.seasons === 'denied') return null;
      if (!d.tables[t]) {
        d.tables[t] = c.seasons === 'on' ? JSON.parse(JSON.stringify((window.__FAKE_SEASONS || {})[t] || [])).concat((c.moreSeasons || {})[t] || []) : [];
        // Session 27: dropSessions: <camp_season_id> leaves out the sample's own sessions of that season (moreSeasons stay)
        if (t === 'camp_sessions' && c.dropSessions) d.tables[t] = d.tables[t].filter(function (r) { return r.camp_season_id !== c.dropSessions || ((c.moreSeasons || {})[t] || []).some(function (m) { return m.id === r.id && m.label === r.label; }); });
        // Session 24: seasonPatch: { <camp id>: { price_text: … } } changes that camp's camp_seasons row as it starts
        if (t === 'camp_seasons') d.tables[t].forEach(function (r) { Object.assign(r, (c.seasonPatch || {})[r.camp_id] || {}); });
      }
    }
    return d.tables[t] || (d.tables[t] = []);
  }
  function checkRow(t, row, d, c) {   // types, NOT NULL and the checks of the 2027 tables; an error response, or null
    var spec = OWNER_TABLES[t];
    for (var k in row) if (row[k] != null && spec.cols[k] && !spec.cols[k](row[k])) return err('22P02', 'invalid input syntax for column "' + k + '": "' + row[k] + '"');
    for (var i = 0; i < (spec.notNull || []).length; i++) if (row[spec.notNull[i]] == null) return err('23502', 'null value in column "' + spec.notNull[i] + '" of relation "' + t + '" violates not-null constraint');
    var over = overLimit(t, row); if (over) return over;
    if (t === 'camp_sessions') {
      if (row.end_date < row.start_date) return err('23514', 'new row for relation "camp_sessions" violates check constraint "camp_sessions_dates_check"');
      if ([row.age_min, row.age_max].some(function (a) { return a != null && (a < 0 || a > 21); }) || (row.age_min != null && row.age_max != null && Number(row.age_min) > Number(row.age_max))) return err('23514', 'new row for relation "camp_sessions" violates check constraint "camp_sessions_ages_check"');
      if (!(tableRows('camp_seasons', c, d) || []).some(function (s) { return String(s.id) === String(row.camp_season_id); })) return err('23503', 'insert or update on table "camp_sessions" violates foreign key constraint "camp_sessions_camp_season_id_fkey"');
    }
    if (t === 'camp_seasons' && d.tables.camp_seasons.some(function (s) { return s !== row && String(s.camp_id) === String(row.camp_id) && String(s.season_year) === String(row.season_year); })) return err('23505', 'duplicate key value violates unique constraint "camp_seasons_camp_id_season_year_key"');
    return null;
  }
  Query.prototype.ownerTables = function (c) {
    var d = db(), t = this.t, s = session(), uid = s && s.user.id, self = this, spec = OWNER_TABLES[t], e;
    var rows = tableRows(t, c, d);
    if (rows === undefined) return err('42P01', 'relation "public.' + t + '" does not exist');
    if (!rows) return err('42501', 'permission denied for table ' + t);
    var known = function (k) { return !spec.cols || spec.cols[k] !== undefined; };
    var bad = this.filters.map(function (f) { return f[0]; }).concat(this.cols && this.cols !== '*' ? this.cols.split(',').map(function (x) { return x.trim(); }) : []).find(function (k) { return !known(k); });
    if (bad) return err('42703', 'column ' + t + '.' + bad + ' does not exist');
    if (this.v) { bad = (Array.isArray(this.v) ? this.v : [this.v]).map(Object.keys).reduce(function (a, b) { return a.concat(b); }, []).find(function (k) { return !known(k); }); if (bad) return err('PGRST204', "Could not find the '" + bad + "' column of '" + t + "' in the schema cache"); }
    var match = function (r) { return self.filters.every(function (f) { return f[2] === 'in' ? f[1].some(function (v) { return String(v) === String(r[f[0]]); }) : r[f[0]] != null && String(r[f[0]]) === String(f[1]); }); };
    var shown = function (r) { var o = {}; Object.keys(r).forEach(function (k) { o[k] = r[k] === 'NOW' ? now() : r[k]; }); if (self.cols && self.cols !== '*') { var p = {}; self.cols.split(',').forEach(function (k) { p[k.trim()] = o[k.trim()]; }); return p; } return o; };
    var save = function () { if (t === 'camps') return; saveDb(d); };
    if (this.op === 'insert') {
      var list = Array.isArray(this.v) ? this.v : [this.v], made = [];
      for (var i = 0; i < list.length; i++) {
        var row = Object.assign({}, list[i]);
        if (t === 'camp_edit_requests') { if (row.id == null) row.id = uuid(); if (row.status == null) row.status = 'pending'; if (row.created_at == null) row.created_at = now(); }
        else if (row.id == null) row.id = rows.reduce(function (m, r) { return Math.max(m, Number(r.id) || 0); }, 0) + 1;
        if (t === 'camp_seasons' || t === 'camp_sessions') { row.created_at = row.created_at || now(); row.updated_at = now(); }
        if (!allowed(t, 'insert', row, d, uid, c)) return err('42501', 'new row violates row-level security policy for table "' + t + '"');
        rows.push(row); if ((e = checkRow(t, row, d, c))) { rows.pop(); return e; }
        made.push(row);
      }
      save(); return this.returning ? this.finish(made.map(shown)) : { data: null, error: null };
    }
    var hit = rows.filter(function (r) { return match(r) && allowed(t, self.op === 'select' ? 'select' : self.op, r, d, uid, c) && allowed(t, 'select', r, d, uid, c); });
    if (this.op === 'update') {
      if (t === 'camps') { d.campPatch = d.campPatch || {}; hit.forEach(function (r) { d.campPatch[r.id] = Object.assign(d.campPatch[r.id] || {}, self.v); Object.assign(r, self.v); }); saveDb(d); return this.returning ? this.finish(hit.map(shown)) : { data: null, error: null }; }
      for (var j = 0; j < hit.length; j++) {
        var before = Object.assign({}, hit[j]); Object.assign(hit[j], this.v);
        if (t === 'camp_seasons' || t === 'camp_sessions') hit[j].updated_at = now();
        if (!allowed(t, 'update', hit[j], d, uid, c)) { Object.keys(hit[j]).forEach(function (k) { delete hit[j][k]; }); Object.assign(hit[j], before); return err('42501', 'new row violates row-level security policy for table "' + t + '"'); }
        if ((e = checkRow(t, hit[j], d, c))) { Object.keys(hit[j]).forEach(function (k) { delete hit[j][k]; }); Object.assign(hit[j], before); return e; }
      }
      save(); return this.returning ? this.finish(hit.map(shown)) : { data: null, error: null };
    }
    if (this.op === 'delete') {
      if (t === 'camps') return { data: this.returning ? [] : null, error: null };
      d.tables[t] = rows.filter(function (r) { return hit.indexOf(r) < 0; });
      if (t === 'camp_seasons') { var gone = hit.map(function (r) { return String(r.id); }); d.tables.camp_sessions = (d.tables.camp_sessions || []).filter(function (x) { return gone.indexOf(String(x.camp_season_id)) < 0; }); }
      save(); return this.returning ? this.finish(hit.map(shown)) : { data: null, error: null };
    }
    if (this.sort) { var k = this.sort, dir = this.desc ? -1 : 1; hit = hit.slice().sort(function (a, b) { return (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * dir; }); }
    return this.finish((this.r ? hit.slice(this.r[0], this.r[1] + 1) : hit).map(shown));
  };
  Query.prototype.finish = function (rows) {
    if (!this.one) return { data: rows, error: null };
    if (this.one === 'maybe' && rows.length === 0) return { data: null, error: null };
    return rows.length === 1 ? { data: rows[0], error: null } : err('PGRST116', 'JSON object requested, multiple (or no) rows returned');
  };

  var listeners = [];
  var emit = function (ev, s) { listeners.forEach(function (f) { f(ev, s); }); };
  var publicUser = function (u) { return { id: u.id, email: u.email, created_at: u.created_at }; };
  var tooShort = function (pw) { return String(pw == null ? '' : pw).length < 8; }, WEAK = { code: 'weak_password', message: 'simulated failure: Password should be at least 8 characters.' };
  // Session 32: fail: { 'auth.…': 'limit' } = too many tries, with the service's own status and code
  var refusal = function (key, message) { var f = shouldFail(key); return !f ? null : f === 'limit' ? { status: 429, code: 'over_email_send_rate_limit', message: 'simulated failure: For security purposes, you can only request this after 52 seconds.' }
    : f === 'network' ? { name: 'AuthRetryableFetchError', status: 0, message: 'simulated failure: Failed to fetch' } : { message: message }; }; // 'network': the service can't be reached (as supabase-js reports it)
  var auth = {
    // recovery: 'email' = the page was opened from the reset link sent to that address: like the real library, the link
    // signs the person in and the page hears PASSWORD_RECOVERY (and, here, nothing else: the site must not need SIGNED_IN).
    onAuthStateChange: function (f) {
      listeners.push(f);
      setTimeout(function () {
        var c = cfg(), u = c.recovery && db().users.find(function (x) { return x.email === c.recovery; });
        if (u) { delete c.recovery; write('__fake_cfg', c); var s = { user: publicUser(u) }; write('__fake_session', s); f('PASSWORD_RECOVERY', s); return; }
        if (!c.noInitialSession) f('INITIAL_SESSION', session());
      }, cfg().authDelay || 0);
      return { data: { subscription: { unsubscribe: function () {} } } };
    },
    // fail: "auth.getSession" = an expired sign-in that can't be renewed without a connection (Session 31)
    getSession: async function () { await wait(1); if (shouldFail('auth.getSession')) return { data: { session: null }, error: { name: 'AuthRetryableFetchError', message: 'simulated failure' } }; return { data: { session: session() }, error: null }; },
    // Session 31a: like the live setting, a new password needs 8 characters (sign-up and updateUser). Logging in never checks the length.
    signUp: async function (o) {
      var no;
      await wait(cfg().latency == null ? 5 : cfg().latency);
      if ((no = refusal('auth.signUp', 'simulated failure'))) return { data: { user: null }, error: no };
      if (tooShort(o.password)) return { data: { user: null }, error: WEAK };
      var d = db(); if (d.users.some(function (u) { return u.email === o.email; })) return { data: { user: null }, error: { message: 'User already registered' } };
      var u = { id: uuid(), email: o.email, password: o.password, created_at: new Date().toISOString() }; d.users.push(u); saveDb(d);
      var s = { user: publicUser(u) }; write('__fake_session', s); emit('SIGNED_IN', s);   // Confirm email is OFF: signed in at once
      return { data: { user: s.user, session: s }, error: null };
    },
    signInWithPassword: async function (o) {
      var no;
      (window.__fakeLogIns = window.__fakeLogIns || []).push({ duringSignOut: (window.__fakeSignOuts || []).some(function (x) { return !x.done; }) });
      await wait(cfg().latency == null ? 5 : cfg().latency);
      if ((no = refusal('auth.signInWithPassword', 'simulated failure: Email not confirmed'))) return { data: { user: null }, error: no };
      var u = db().users.find(function (x) { return x.email === o.email && x.password === o.password; });
      if (!u) return { data: { user: null }, error: { message: 'Invalid login credentials' } };
      var s = { user: publicUser(u) }; write('__fake_session', s); emit('SIGNED_IN', s);
      return { data: { user: s.user, session: s }, error: null };
    },
    // Session 25: like the real library (2.120): scope 'local' forgets the sign-in first, then tells the service (signOutDelay: ms);
    // without it, the service is told first. fail: "auth.signOut" = no answer from the service. Each call: window.__fakeSignOuts.
    signOut: async function (o) {
      var local = !!(o && o.scope === 'local'), call = { scope: local ? 'local' : 'global', done: false };
      (window.__fakeSignOuts = window.__fakeSignOuts || []).push(call);
      var forget = function () { localStorage.removeItem('__fake_session'); emit('SIGNED_OUT', null); };
      await wait(1); if (local) forget();
      await wait(cfg().signOutDelay || 0); call.done = true;
      if (shouldFail('auth.signOut')) return { error: { message: 'simulated failure' } };
      if (!local) forget();
      return { error: null };
    },
    // The reset email (never really sent): each address asked for is in window.__fakeResets. fail: "auth.resetPasswordForEmail" / "auth.updateUser".
    resetPasswordForEmail: async function (email) {
      var no;
      await wait(cfg().latency == null ? 5 : cfg().latency);
      if ((no = refusal('auth.resetPasswordForEmail', 'simulated failure: For security purposes, you can only request this after 52 seconds.'))) return { data: null, error: no };
      (window.__fakeResets = window.__fakeResets || []).push(email); return { data: {}, error: null };
    },
    updateUser: async function (o) {
      var no;
      await wait(cfg().latency == null ? 5 : cfg().latency);
      if ((no = refusal('auth.updateUser', 'simulated failure: New password should be different from the old password.'))) return { data: { user: null }, error: no };
      var s = session(), d = db(), u = s && d.users.find(function (x) { return x.id === s.user.id; });
      if (!u) return { data: { user: null }, error: { message: 'Auth session missing!' } };
      if (o && o.password && tooShort(o.password)) return { data: { user: null }, error: WEAK };
      if (o && o.password) u.password = o.password; saveDb(d); emit('USER_UPDATED', s);
      return { data: { user: publicUser(u) }, error: null };
    },
    // The owner's login link. Setting magicLink: 'click' = the owner at once clicks the link in the email (signed in); otherwise only "sent".
    signInWithOtp: async function (o) {
      window.__fakeLog.push({ key: 'auth.signInWithOtp' }); // Session 37: counted (D-4)
      await wait(cfg().latency == null ? 5 : cfg().latency);
      var no = refusal('auth.signInWithOtp', 'simulated failure'); if (no) return { data: {}, error: no };
      var u = db().users.find(function (x) { return x.email === o.email; });
      if (!u && o.options && o.options.shouldCreateUser === false) return { data: {}, error: { status: 422, code: 'otp_disabled', message: 'Signups not allowed for otp' } };
      if (u && cfg().magicLink === 'click') setTimeout(function () { var s = { user: publicUser(u) }; write('__fake_session', s); emit('SIGNED_IN', s); }, 20);
      return { data: {}, error: null };
    }
  };
  // What P can do in the dashboard: delete a person's login (everything of theirs goes with it).
  // And what P does for camp owners: invite a login, add a camp_owners row, add a site_admins row.
  var userId = function (d, email) { var u = d.users.find(function (x) { return x.email === email; }); if (!u) throw new Error('no login ' + email); return u.id; };
  window.__fakeAdmin = {
    deleteUser: function (email) {
      var d = db(), ids = d.users.filter(function (u) { return u.email === email; }).map(function (u) { return u.id; });
      d.users = d.users.filter(function (u) { return ids.indexOf(u.id) < 0; }); cascade(d, 'auth.users', ids); saveDb(d);
    },
    inviteUser: function (email, password) { var d = db(); if (!d.users.some(function (u) { return u.email === email; })) d.users.push({ id: uuid(), email: email, password: password || uuid(), created_at: now() }); saveDb(d); return userId(d, email); },
    addOwner: function (email, campId) { var d = db(); (d.tables.camp_owners = d.tables.camp_owners || []).push({ user_id: userId(d, email), camp_id: campId }); saveDb(d); },
    // Session 31: another tab of the same browser. told: this tab hears the news at once, as Supabase passes it on (false: a sleeping tab misses it)
    otherTab: function (event, email, told) {
      var d = db(), u = email && d.users.find(function (x) { return x.email === email; }), s = u ? { user: publicUser(u) } : null;
      if (s) write('__fake_session', s); else localStorage.removeItem('__fake_session');
      if (told) emit(event, s);
    },
    makeAdmin: function (email) { var d = db(); (d.tables.site_admins = d.tables.site_admins || []).push({ user_id: userId(d, email) }); saveDb(d); }
  };
  // Session 23: signInLink: 'email' = the page was opened from that person's magic or invite link (#access_token=…&type=…).
  // Like the real library, the client reads the link and clears the address as soon as it starts; the page then hears only
  // INITIAL_SESSION (signed in), never SIGNED_IN: the hardest case for the site.
  var readSignInLink = function () {
    var c = cfg(), u = c.signInLink && /access_token=/.test(location.hash) && db().users.find(function (x) { return x.email === c.signInLink; });
    if (c.recovery && /type=recovery/.test(location.hash)) history.replaceState(history.state, '', location.pathname + location.search); // Session 31: the reset link's address is cleared the same way
    if (!u) return;
    delete c.signInLink; write('__fake_cfg', c); write('__fake_session', { user: publicUser(u) });
    history.replaceState(history.state, '', location.pathname + location.search);
  };
  window.supabase = { createClient: function () { readSignInLink(); return { auth: auth, from: function (t) { return new Query(t); } }; } };
})();
