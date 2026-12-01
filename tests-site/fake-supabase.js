// In-memory stand-in for the supabase-js library, used only by the tests. It never makes a network request.
// Data survives a page reload through this test page's own localStorage. Like the real library:
//   - a query does nothing until it is awaited (or .then is called);
//   - errors come back as { data: null, error }, they are not thrown;
//   - "own rows" security: a signed-in user sees and changes only their own rows; signed out, none.
//   - the parent tables' rules are the real ones (see SCHEMA).
// Settings (localStorage "__fake_cfg"): { latency, authDelay, campsDelay, schedulesUnique: 'old'|'new', notesColumn: false, campPatch, fail: { "user_schedules.insert": true | n } }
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
      user_id: { type: 'uuid', notNull: true, fk: USER_FK }, camp_supabase_id: { type: 'integer', notNull: true }, created_at: { type: 'timestamptz', def: now } } },
    user_schedules: { own: 'user_id', pk: ['id'], unique: [], columns: {   // unique: see uniqueRules()
      id: { type: 'uuid', notNull: true, def: uuid }, user_id: { type: 'uuid', notNull: true, fk: USER_FK }, child_id: { type: 'uuid', notNull: true, fk: { refs: 'user_children' } },
      camp_supabase_id: { type: 'integer', notNull: true }, registered: { type: 'boolean', def: function () { return false; } }, custom_dates: { type: 'text' }, notes: { type: 'text' }, created_at: { type: 'timestamptz', def: now } } }
  };
  // The switch (setting schedulesUnique): 'old' = the rule found live on Nov 30, 2026; 'new' = after schedule-weeks-unique-2026-11-30.sql.
  var SCHEDULES_UNIQUE = {
    old: { name: 'user_schedules_child_id_camp_supabase_id_key', cols: ['child_id', 'camp_supabase_id'] },
    'new': { name: 'user_schedules_child_id_camp_supabase_id_custom_dates_key', cols: ['child_id', 'camp_supabase_id', 'custom_dates'] }
  };
  function uniqueRules(table) {
    var rules = [{ name: table + '_pkey', cols: SCHEMA[table].pk }].concat(SCHEMA[table].unique);
    if (table === 'user_schedules') rules.push(SCHEDULES_UNIQUE[cfg().schedulesUnique === 'old' ? 'old' : 'new']);
    return rules;
  }
  function columnsOf(table) {   // setting notesColumn: false = the table before "notes" was added (Nov 30, 2026)
    return Object.keys(SCHEMA[table].columns).filter(function (c) { return !(table === 'user_schedules' && c === 'notes' && cfg().notesColumn === false); });
  }
  var TYPES = {
    uuid: function (v) { return typeof v === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v); },
    integer: function (v) { return /^-?\d+$/.test(String(v)); },
    'boolean': function (v) { return typeof v === 'boolean' || v === 'true' || v === 'false'; },
    text: function () { return true; }, timestamptz: function (v) { return !isNaN(Date.parse(v)); }
  };
  // Checks a row that is about to be stored, in Postgres' order: types, "own rows", NOT NULL, primary key and unique, foreign keys.
  // Returns an error response, or null.
  function refused(d, table, row, uid, existing) {
    var t = SCHEMA[table], cols = Object.keys(t.columns), c, i;
    for (i = 0; i < cols.length; i++) { c = cols[i]; if (row[c] != null && !TYPES[t.columns[c].type](row[c])) return err('22P02', 'invalid input syntax for type ' + t.columns[c].type + ': "' + row[c] + '"'); }
    if (!uid || row[t.own] !== uid) return err('42501', 'new row violates row-level security policy for table "' + table + '"');
    for (i = 0; i < cols.length; i++) { c = cols[i]; if (t.columns[c].notNull && row[c] == null) return err('23502', 'null value in column "' + c + '" of relation "' + table + '" violates not-null constraint'); }
    var rules = uniqueRules(table);
    for (i = 0; i < rules.length; i++) {
      var twin = d.tables[table].some(function (r) { return r !== existing && rules[i].cols.every(function (k) { return r[k] != null && row[k] != null && String(r[k]) === String(row[k]); }); });   // empty values never count as equal
      if (twin) return err('23505', 'duplicate key value violates unique constraint "' + rules[i].name + '"');
    }
    for (i = 0; i < cols.length; i++) {
      c = cols[i]; var fk = t.columns[c].fk; if (!fk || row[c] == null) continue;
      var parents = fk.refs === 'auth.users' ? d.users : d.tables[fk.refs];   // as in Postgres, not limited to own rows
      if (!parents.some(function (p) { return p.id === row[c]; })) return err('23503', 'insert or update on table "' + table + '" violates foreign key constraint "' + table + '_' + c + '_fkey"');
    }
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
  function db() { return read('__fake_db', { users: [], tables: { user_profiles: [], user_children: [], user_schedules: [], user_saved_camps: [] } }); }
  function saveDb(d) { write('__fake_db', d); }
  function session() { return read('__fake_session', null); }
  function shouldFail(key) {
    var c = cfg(), f = c.fail && c.fail[key];
    if (!f) return false;
    if (typeof f === 'number') { c.fail[key] = f - 1; write('__fake_cfg', c); }
    return f;
  }

  function Query(table) { this.t = table; this.op = 'select'; this.filters = []; }
  Query.prototype.select = function () { if (this.op !== 'select') this.returning = true; return this; };
  Query.prototype.insert = function (v) { this.op = 'insert'; this.v = v; return this; };
  Query.prototype.update = function (v) { this.op = 'update'; this.v = v; return this; };
  Query.prototype.delete = function () { this.op = 'delete'; return this; };
  Query.prototype.eq = function (c, v) { this.filters.push([c, v]); return this; };
  Query.prototype.order = function (c) { this.sort = c; return this; };
  Query.prototype.range = function (a, b) { this.r = [a, b]; return this; };
  Query.prototype.single = function () { this.one = true; return this; };
  Query.prototype.then = function (a, b) { return this.run().then(a, b); };   // lazy, as in supabase-js
  Query.prototype.run = async function () {
    var c = cfg(), key = this.t + '.' + this.op;
    window.__fakeLog.push({ key: key, v: this.v, filters: this.filters });
    await wait(this.t === 'camps' ? (c.campsDelay || 0) : (c.latency == null ? 5 : c.latency));
    var f = shouldFail(key);
    if (f === 'network') throw new TypeError('Failed to fetch');
    if (f) return err('XX000', 'simulated failure');
    if (this.t === 'camps') { var patch = c.campPatch || {}, all = (window.__FAKE_CAMPS || []).map(function (x) { return Object.assign({}, x, patch[x.id]); }); return this.finish(this.r ? all.slice(this.r[0], this.r[1] + 1) : all); }
    if (this.t === 'camp_seasons' || this.t === 'camp_sessions') return this.seasonRows(c.seasons);
    if (!SCHEMA[this.t]) return this.finish([]);                                // site_admins, camp_owners …: nobody
    var d = db(), t = this.t, rows = d.tables[t], s = session(), uid = s && s.user.id, own = SCHEMA[t].own, self = this, cols = columnsOf(t), bad, e;
    if (this.op === 'insert' || this.op === 'update') {
      bad = Object.keys(this.v).find(function (k) { return cols.indexOf(k) < 0; });
      if (bad) return err('PGRST204', "Could not find the '" + bad + "' column of '" + t + "' in the schema cache");
    }
    for (var i = 0; i < this.filters.length; i++) {
      var col = this.filters[i][0], val = this.filters[i][1];
      if (cols.indexOf(col) < 0) return err('42703', 'column ' + t + '.' + col + ' does not exist');
      if (!TYPES[SCHEMA[t].columns[col].type](val)) return err('22P02', 'invalid input syntax for type ' + SCHEMA[t].columns[col].type + ': "' + val + '"');
    }
    var mine = function (r) { return uid && r[own] === uid && self.filters.every(function (x) { return r[x[0]] != null && String(r[x[0]]) === String(x[1]); }); };
    var plain = function (r) { var o = {}; cols.forEach(function (k) { o[k] = r[k]; }); return o; };   // without "notes" while the column is not there
    if (this.op === 'insert') {
      var row = {};
      cols.forEach(function (k) { var c = SCHEMA[t].columns[k]; row[k] = self.v[k] !== undefined ? self.v[k] : c.def ? c.def() : null; });
      if ((e = refused(d, t, row, uid, null))) return e;
      rows.push(row); saveDb(d);
      return this.returning ? this.finish([row]) : { data: null, error: null };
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
  // 2027 tables. Setting seasons: 'on' = readable, rows from seasons.sample.json; 'denied' = the database refuses to read them;
  // otherwise readable but empty. "NOW" in the sample is the moment of the test.
  Query.prototype.seasonRows = function (how) {
    if (how === 'denied') return err('42501', 'permission denied for table ' + this.t);
    var rows = how === 'on' ? ((window.__FAKE_SEASONS || {})[this.t] || []) : [], self = this;
    rows = rows.filter(function (r) { return self.filters.every(function (f) { return String(r[f[0]]) === String(f[1]); }); })
      .map(function (r) { var o = Object.assign({}, r); Object.keys(o).forEach(function (k) { if (o[k] === 'NOW') o[k] = now(); }); return o; });
    return this.finish(this.r ? rows.slice(this.r[0], this.r[1] + 1) : rows);
  };
  Query.prototype.finish = function (rows) {
    if (!this.one) return { data: rows, error: null };
    return rows.length === 1 ? { data: rows[0], error: null } : err('PGRST116', 'JSON object requested, multiple (or no) rows returned');
  };

  var listeners = [];
  var emit = function (ev, s) { listeners.forEach(function (f) { f(ev, s); }); };
  var publicUser = function (u) { return { id: u.id, email: u.email, created_at: u.created_at }; };
  var auth = {
    onAuthStateChange: function (f) { listeners.push(f); setTimeout(function () { if (!cfg().noInitialSession) f('INITIAL_SESSION', session()); }, cfg().authDelay || 0); return { data: { subscription: { unsubscribe: function () {} } } }; },
    getSession: async function () { await wait(1); return { data: { session: session() }, error: null }; },
    signUp: async function (o) {
      await wait(cfg().latency == null ? 5 : cfg().latency);
      if (shouldFail('auth.signUp')) return { data: { user: null }, error: { message: 'simulated failure' } };
      var d = db(); if (d.users.some(function (u) { return u.email === o.email; })) return { data: { user: null }, error: { message: 'User already registered' } };
      var u = { id: uuid(), email: o.email, password: o.password, created_at: new Date().toISOString() }; d.users.push(u); saveDb(d);
      var s = { user: publicUser(u) }; write('__fake_session', s); emit('SIGNED_IN', s);   // Confirm email is OFF: signed in at once
      return { data: { user: s.user, session: s }, error: null };
    },
    signInWithPassword: async function (o) {
      await wait(cfg().latency == null ? 5 : cfg().latency);
      var u = db().users.find(function (x) { return x.email === o.email && x.password === o.password; });
      if (!u) return { data: { user: null }, error: { message: 'Invalid login credentials' } };
      var s = { user: publicUser(u) }; write('__fake_session', s); emit('SIGNED_IN', s);
      return { data: { user: s.user, session: s }, error: null };
    },
    signOut: async function () { await wait(1); localStorage.removeItem('__fake_session'); emit('SIGNED_OUT', null); return { error: null }; },
    resetPasswordForEmail: async function () { return { error: null }; }, updateUser: async function () { return { error: null }; }, signInWithOtp: async function () { return { error: null }; }
  };
  // What P can do in the dashboard: delete a person's login (everything of theirs goes with it).
  window.__fakeAdmin = { deleteUser: function (email) {
    var d = db(), ids = d.users.filter(function (u) { return u.email === email; }).map(function (u) { return u.id; });
    d.users = d.users.filter(function (u) { return ids.indexOf(u.id) < 0; }); cascade(d, 'auth.users', ids); saveDb(d);
  } };
  window.supabase = { createClient: function () { return { auth: auth, from: function (t) { return new Query(t); } }; } };
})();
