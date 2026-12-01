// In-memory stand-in for the supabase-js library, used only by the tests. It never makes a network request.
// Data survives a page reload through this test page's own localStorage. Like the real library:
//   - a query does nothing until it is awaited (or .then is called);
//   - errors come back as { data: null, error }, they are not thrown;
//   - "own rows" security: a signed-in user sees and changes only their own rows; signed out, none.
// Settings (localStorage "__fake_cfg"): { latency, authDelay, campsDelay, notesColumn, fail: { "user_schedules.insert": true | n } }
//   fail: true = always, a number = that many times, "network" = the request itself throws.
(function () {
  var read = function (k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  var write = function (k, v) { localStorage.setItem(k, JSON.stringify(v)); };
  var cfg = function () { return read('__fake_cfg', {}); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var OWNER = { user_profiles: 'id', user_children: 'user_id', user_schedules: 'user_id', user_saved_camps: 'user_id' };
  // Columns as in the Nov 24, 2026 exports (user_schedules has no "notes"; user_saved_camps from index.html).
  var COLUMNS = { user_profiles: ['id', 'full_name', 'zip', 'created_at'], user_children: ['id', 'user_id', 'name', 'age', 'emoji', 'sort_order', 'created_at'],
    user_schedules: ['id', 'user_id', 'child_id', 'camp_supabase_id', 'registered', 'created_at', 'custom_dates'], user_saved_camps: ['id', 'user_id', 'camp_supabase_id', 'created_at'] };
  window.__fakeLog = [];
  var err = function (code, message) { return { data: null, error: { code: code, message: message } }; };
  var uuid = function () { return crypto.randomUUID(); };
  function db() { return read('__fake_db', { users: [], tables: { user_profiles: [], user_children: [], user_schedules: [], user_saved_camps: [] }, next: 100 }); }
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
    if (this.t === 'camps') { var all = window.__FAKE_CAMPS || []; return this.finish(this.r ? all.slice(this.r[0], this.r[1] + 1) : all); }
    if (!OWNER[this.t]) return this.finish([]);                                // site_admins, camp_owners …: nobody
    var d = db(), rows = d.tables[this.t], s = session(), uid = s && s.user.id, own = OWNER[this.t], self = this;
    var cols = COLUMNS[this.t].concat(this.t === 'user_schedules' && c.notesColumn ? ['notes'] : []);
    var bad = this.v && Object.keys(this.v).find(function (k) { return cols.indexOf(k) < 0; });
    if (bad) return err('PGRST204', "Could not find the '" + bad + "' column of '" + this.t + "' in the schema cache");
    var mine = function (r) { return uid && r[own] === uid && self.filters.every(function (x) { return String(r[x[0]]) === String(x[1]); }); };
    if (this.op === 'insert') {
      if (!uid || this.v[own] !== uid) return err('42501', 'new row violates row-level security policy for table "' + this.t + '"');
      if (this.t === 'user_profiles' && rows.some(function (r) { return r.id === self.v.id; })) return err('23505', 'duplicate key value violates unique constraint');
      var row = Object.assign({ created_at: new Date().toISOString() }, this.t === 'user_profiles' ? { full_name: null, zip: null } : { id: this.t === 'user_children' ? uuid() : d.next++ }, this.v);
      rows.push(row); saveDb(d);
      return this.returning ? this.finish([row]) : { data: null, error: null };
    }
    var hit = rows.filter(mine);
    if (this.op === 'update') { hit.forEach(function (r) { Object.assign(r, self.v); }); saveDb(d); return this.returning ? this.finish(hit) : { data: null, error: null }; }
    if (this.op === 'delete') { d.tables[this.t] = rows.filter(function (r) { return hit.indexOf(r) < 0; }); saveDb(d); return this.returning ? this.finish(hit) : { data: null, error: null }; }
    if (this.sort) hit = hit.slice().sort(function (a, b) { return a[self.sort] > b[self.sort] ? 1 : -1; });
    return this.finish(hit);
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
  window.supabase = { createClient: function () { return { auth: auth, from: function (t) { return new Query(t); } }; } };
})();
