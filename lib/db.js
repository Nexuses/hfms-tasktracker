import { gunzipSync } from 'zlib';
import fs from 'fs';
import path from 'path';

// Neon / Postgres when DATABASE_URL is set; otherwise a temporary SQLite file.
const RAW_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.NEON_DATABASE_URL || '';
const PG_URL = RAW_URL.replace(/([?&])(sslmode|channel_binding)=[^&]*/g, '$1').replace(/[?&]+$/, '').replace(/\?&/, '?');
export const storage = PG_URL ? 'neon' : 'temporary';

export const FIELDS = ['code', 'project', 'section', 'area', 'requirement', 'source', 'status', 'conformance', 'priority', 'owner', 'qc', 'start', 'due', 'basis', 'depends_on', 'dependencies', 'roadblocks', 'risks', 'uat', 'remarks', 'rsm_ref', 'progress', 'blocked_by', 'type'];

let driver;
async function getDriver() {
  if (driver) return driver;
  if (PG_URL) {
    const { Pool } = (await import('pg')).default ?? (await import('pg'));
    const local = /localhost|127\.0\.0\.1/.test(PG_URL);
    const pool = new Pool({ connectionString: PG_URL, max: 3, ssl: local ? false : { rejectUnauthorized: false } });
    const conv = s => { let i = 0; return s.replace(/\?/g, () => `$${++i}`); };
    driver = {
      kind: 'pg',
      async all(sql, args = []) { return (await pool.query(conv(sql), args)).rows; },
      async tx(stmts) {
        const c = await pool.connect();
        try { await c.query('BEGIN'); for (const s of stmts) await c.query(conv(s.sql), s.args || []); await c.query('COMMIT'); }
        catch (e) { await c.query('ROLLBACK'); throw e; } finally { c.release(); }
      },
    };
  } else {
    const { createClient } = await import('@libsql/client');
    const client = createClient({ url: 'file:/tmp/cx-tracker.db' });
    driver = {
      kind: 'sqlite',
      async all(sql, args = []) { const rs = await client.execute({ sql, args }); return rs.rows.map(r => Object.fromEntries(rs.columns.map(c => [c, r[c]]))); },
      async tx(stmts) { await client.batch(stmts.map(s => ({ sql: s.sql, args: s.args || [] })), 'write'); },
    };
  }
  return driver;
}

const SEED_PROJECTS = [
  ['rsm', 'RSM VoC Kuwait', 'RSM Kuwait Voice of Client platform: Checklist current and new features plus Phase 1 add-ons', '#635bff', 1],
  ['saas', 'SaaS Product', 'Stand-alone white-label Client Experience SaaS: S-01 to S-29 and Phase 2 items', '#0570de', 2],
];
const SEED_PEOPLE = [['Ekansh', 'Developer'], ['Sharon', 'QC'], ['Shivali', 'QC'], ['Neeraj', 'Product owner'], ['RSM', 'Client']];
const SEED_STAGES = [['To do', '#a3acba', 1, 0], ['In progress', '#0570de', 2, 0], ['In UAT', '#f5a623', 3, 0], ['Blocked', '#df1b41', 4, 0], ['Done', '#1ea672', 5, 1]];
const SEED_PARTIES = [['RSM', '#df1b41', 'Client: RSM Kuwait'], ['Nexuses', '#635bff', 'Delivery team']];
const SEED_REMINDERS = [
  ['UAT sign-off window closes (C-02 to C-05, Phase 1 add-ons)', 'rsm', '2026-12-05', 'Confirm RSM has signed off the In UAT items so they can go to production.'],
  ['SaaS Sprint 1 review: client data and Phase 2 foundation', 'saas', '2026-12-15', 'Review S-04 to S-09 and P2-01, P2-05, P2-06.'],
];

let ready;
async function init() {
  const d = await getDriver();
  const pk = d.kind === 'pg' ? 'SERIAL PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  const ddl = [
    `CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, name TEXT, description TEXT DEFAULT '', color TEXT DEFAULT '#635bff', sort INTEGER DEFAULT 0)`,
    `CREATE TABLE IF NOT EXISTS people (id ${pk}, name TEXT UNIQUE, role TEXT DEFAULT '', email TEXT DEFAULT '')`,
    `CREATE TABLE IF NOT EXISTS tasks (id ${pk}, ${FIELDS.map(f => f === 'progress' ? 'progress INTEGER DEFAULT 0' : `${f} TEXT DEFAULT ''`).join(', ')}, updated_at TEXT)`,
    `CREATE TABLE IF NOT EXISTS activity (id ${pk}, task_id INTEGER, code TEXT, project TEXT, at TEXT, text TEXT, actor TEXT DEFAULT '')`,
    `CREATE TABLE IF NOT EXISTS stages (id ${pk}, name TEXT UNIQUE, color TEXT DEFAULT '#a3acba', sort INTEGER DEFAULT 0, done INTEGER DEFAULT 0)`,
    `CREATE TABLE IF NOT EXISTS parties (id ${pk}, name TEXT UNIQUE, color TEXT DEFAULT '#635bff', description TEXT DEFAULT '')`,
    `CREATE TABLE IF NOT EXISTS reminders (id ${pk}, title TEXT, project TEXT DEFAULT '', task_id INTEGER, due TEXT, note TEXT DEFAULT '', done INTEGER DEFAULT 0, created_by TEXT DEFAULT '')`,
  ];
  await d.tx(ddl.map(sql => ({ sql })));
  const [{ n }] = await d.all('SELECT COUNT(*) AS n FROM projects');
  if (Number(n) === 0) {
    await d.tx([
      ...SEED_PROJECTS.map(args => ({ sql: 'INSERT INTO projects (id, name, description, color, sort) VALUES (?,?,?,?,?)', args })),
      ...SEED_PEOPLE.map(args => ({ sql: 'INSERT INTO people (name, role) VALUES (?,?)', args })),
      ...SEED_STAGES.map(args => ({ sql: 'INSERT INTO stages (name, color, sort, done) VALUES (?,?,?,?)', args })),
      ...SEED_PARTIES.map(args => ({ sql: 'INSERT INTO parties (name, color, description) VALUES (?,?,?)', args })),
      ...SEED_REMINDERS.map(args => ({ sql: 'INSERT INTO reminders (title, project, due, note) VALUES (?,?,?,?)', args })),
    ]);
  }
  const [{ n: nt }] = await d.all('SELECT COUNT(*) AS n FROM tasks');
  if (Number(nt) === 0) await seedTasks(d);
}

async function seedTasks(d) {
  const items = JSON.parse(gunzipSync(fs.readFileSync(path.join(process.cwd(), 'lib', 'seed.json.gz'))).toString('utf8'));
  const now = new Date().toISOString();
  const prog = { 'Done': 100, 'In UAT': 80, 'In progress': 40, 'To do': 0, 'Blocked': 0 };
  const stmts = items.map(o => {
    const blocked_by = o.status === 'Blocked' ? (/RSM|brief/i.test(o.dependencies) ? 'RSM' : 'Nexuses') : (/Sequencing/.test(o.roadblocks) ? 'Nexuses' : '');
    const rec = { ...o, code: o.id, progress: prog[o.status] ?? 0, blocked_by, type: 'Feature' };
    return { sql: `INSERT INTO tasks (${FIELDS.join(',')}, updated_at) VALUES (${FIELDS.map(() => '?').join(',')}, ?)`, args: [...FIELDS.map(f => rec[f] ?? ''), now] };
  });
  stmts.push({ sql: 'INSERT INTO activity (task_id, code, project, at, text) VALUES (NULL, ?, ?, ?, ?)', args: ['', '', now, `Imported ${items.length} items from the Feature Conformance Checklist`] });
  await d.tx(stmts);
}

export async function db() {
  if (!ready) ready = init().catch(e => { ready = null; throw e; });
  await ready;
  return driver;
}

export async function reseed() {
  const d = await db();
  await d.tx([{ sql: 'DELETE FROM tasks' }, { sql: 'DELETE FROM activity' }]);
  await seedTasks(d);
}

export async function log(d, task, text, actor = '') {
  await d.all('INSERT INTO activity (task_id, code, project, at, text, actor) VALUES (?,?,?,?,?,?)', [task?.id ?? null, task?.code ?? '', task?.project ?? '', new Date().toISOString(), text, actor]);
}
export const actorOf = req => decodeURIComponent(req.headers.get('x-user') || '').slice(0, 60);

export function authorized(req) {
  const pass = process.env.ADMIN_PASSCODE;
  if (!pass) return true;
  return req.headers.get('x-passcode') === pass;
}
export const deny = () => Response.json({ error: 'Passcode required' }, { status: 401 });
export const norm = t => t && ({ ...t, id: Number(t.id), task_id: t.task_id == null ? t.task_id : Number(t.task_id), progress: t.progress == null ? t.progress : Number(t.progress) });
