import { MongoClient } from 'mongodb';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

// MongoDB Atlas via DATABASE_URL (or MONGODB_URI). Database name: MONGODB_DB, else the one in the URL, else "hfms_tracker".
const URL_ = process.env.DATABASE_URL || process.env.MONGODB_URI || '';
const DB_NAME = process.env.MONGODB_DB || (URL_.match(/mongodb(?:\+srv)?:\/\/[^/]+\/([^?/]+)/)?.[1]) || 'hfms_tracker';
export const storage = 'mongodb';

export const FIELDS = ['code', 'project', 'section', 'area', 'requirement', 'source', 'status', 'conformance', 'priority', 'owner', 'qc', 'start', 'due', 'basis', 'depends_on', 'dependencies', 'roadblocks', 'risks', 'uat', 'remarks', 'rsm_ref', 'progress', 'blocked_by', 'type'];

const SEED_PROJECTS = [
  { id: 'plan', name: 'Dev Timeline', description: 'HFMS Website build plan: Phase 0 to Phase 4, 30 Nov 2026 to 15 Feb 2027 (Dev Timeline sheet)', color: '#635bff', sort: 1 },
  { id: 'scope', name: 'Full Scope', description: 'Everything from the Feature Brief: 11 features, common requirements and open questions (Full Scope sheet)', color: '#0570de', sort: 2 },
];
const SEED_PEOPLE = [['Nexuses', 'Delivery team'], ['HFMS', 'Client: HFMS Comms team'], ['Both', 'Nexuses and HFMS'], ['Team A', 'Website development'], ['Team B', 'Community sign-up and lead system'], ['Neeraj', 'Product owner']];
const SEED_STAGES = [['To do', '#a3acba', 1, 0], ['In progress', '#0570de', 2, 0], ['In UAT', '#f5a623', 3, 0], ['Blocked', '#df1b41', 4, 0], ['Done', '#1ea672', 5, 1]];
const SEED_PARTIES = [['HFMS', '#df1b41', 'Client: HFMS Comms team'], ['Nexuses', '#635bff', 'Delivery team'], ['Penguin', '#f5a623', 'Publisher: audiobook links, sample and narrator details']];
const SEED_REMINDERS = [
  ['Phase 1 review, fixes and CMS training', 'plan', '2026-12-17', 'D-10: review Phase 1 with HFMS before the 18 Dec close.'],
  ['Mid-December deadline: Listening Room, Ink & Airwaves, Idea Shots', 'scope', '2026-12-15', 'Brief deadline for the Phase 1 features 3 to 5.'],
  ['Production go-live', 'plan', '2027-02-15', 'D-26: go-live after UAT with the HFMS team.'],
];

let clientP;
function client() {
  if (!URL_) throw new Error('DATABASE_URL is not set');
  if (!clientP) {
    const g = globalThis;
    g.__hfmsMongo ||= new MongoClient(URL_, { maxPoolSize: 5, serverSelectionTimeoutMS: 10000 }).connect();
    clientP = g.__hfmsMongo.catch(e => { g.__hfmsMongo = null; clientP = null; throw e; });
  }
  return clientP;
}

const strip = d => { if (!d) return d; const { _id, ...rest } = d; return rest; };
async function nextId(db, name) {
  const r = await db.collection('counters').findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
  return (r?.value ?? r).seq;
}
async function nextIds(db, name, n) {
  const r = await db.collection('counters').findOneAndUpdate({ _id: name }, { $inc: { seq: n } }, { upsert: true, returnDocument: 'after' });
  const end = (r?.value ?? r).seq; return Array.from({ length: n }, (_, i) => end - n + 1 + i);
}

/* ---------- auth ---------- */
const hashPw = (pw, salt = crypto.randomBytes(16).toString('hex')) => `${salt}:${crypto.scryptSync(pw, salt, 64).toString('hex')}`;
const checkPw = (pw, stored) => { const [salt, h] = String(stored || '').split(':'); if (!salt || !h) return false; const a = Buffer.from(h, 'hex'), b = crypto.scryptSync(pw, salt, 64); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const b64 = s => Buffer.from(s).toString('base64url');
// Tokens are signed with AUTH_SECRET plus the user's password hash: changing either signs everyone out.
const sign = (payload, key) => crypto.createHmac('sha256', `${process.env.AUTH_SECRET || ''}:${key}`).update(payload).digest('base64url');
const TOKEN_DAYS = 30;

async function ensureAdmin(db) {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase(); const pw = process.env.ADMIN_PASSWORD || '';
  if (!email || !pw) return;
  const users = db.collection('users');
  const u = await users.findOne({ email });
  if (!u) await users.insertOne({ email, name: 'Admin', role: 'admin', password: hashPw(pw), created_at: new Date().toISOString() });
  else if (!checkPw(pw, u.password)) await users.updateOne({ email }, { $set: { password: hashPw(pw) } });
}

export async function login(email, password) {
  const db = await getDb();
  const u = await db.collection('users').findOne({ email: String(email).trim().toLowerCase() });
  if (!u || !checkPw(password, u.password)) return null;
  const payload = b64(JSON.stringify({ e: u.email, x: Date.now() + TOKEN_DAYS * 864e5 }));
  return { token: `${payload}.${sign(payload, u.password)}`, email: u.email, name: u.name || u.email.split('@')[0] };
}

// Returns the signed-in user ({ email, name }) or null. Token from "Authorization: Bearer" or ?t= (CSV download link).
export async function authorized(req) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '') || new URL(req.url).searchParams.get('t') || '';
  const [payload, sig] = tok.split('.');
  if (!payload || !sig) return null;
  let data; try { data = JSON.parse(Buffer.from(payload, 'base64url').toString()); } catch { return null; }
  if (!data?.e || !(data.x > Date.now())) return null;
  const db = await getDb();
  const u = await db.collection('users').findOne({ email: data.e });
  if (!u) return null;
  const good = Buffer.from(sign(payload, u.password)), got = Buffer.from(sig);
  if (good.length !== got.length || !crypto.timingSafeEqual(good, got)) return null;
  return { email: u.email, name: u.name || u.email };
}
export const deny = () => Response.json({ error: 'Please sign in' }, { status: 401 });
export const actorOf = (req, u) => (decodeURIComponent(req.headers.get('x-user') || '') || u?.name || u?.email || '').slice(0, 60);
export const fail = e => Response.json({ error: e.message }, { status: e.status || 500 });
const err = (msg, status = 400) => Object.assign(new Error(msg), { status });

/* ---------- init and seed ---------- */
let ready;
async function init() {
  const db = (await client()).db(DB_NAME);
  await Promise.all([
    db.collection('tasks').createIndex({ id: 1 }, { unique: true }),
    db.collection('activity').createIndex({ task_id: 1, id: -1 }),
    db.collection('users').createIndex({ email: 1 }, { unique: true }),
  ]);
  if (!(await db.collection('projects').countDocuments())) {
    await db.collection('projects').insertMany(SEED_PROJECTS.map(p => ({ ...p })));
    const add = async (name, rows, map) => { const ids = await nextIds(db, name, rows.length); await db.collection(name).insertMany(rows.map((r, i) => ({ id: ids[i], ...map(r) }))); };
    await add('people', SEED_PEOPLE, ([name, role]) => ({ name, role, email: '' }));
    await add('stages', SEED_STAGES, ([name, color, sort, done]) => ({ name, color, sort, done }));
    await add('parties', SEED_PARTIES, ([name, color, description]) => ({ name, color, description }));
    await add('reminders', SEED_REMINDERS, ([title, project, due, note]) => ({ title, project, task_id: null, due, note, done: 0, created_by: '' }));
  }
  await ensureAdmin(db);
  if (!(await db.collection('tasks').countDocuments())) await seedTasks(db);
  return db;
}
export async function getDb() {
  if (!ready) ready = init().catch(e => { ready = null; throw e; });
  return ready;
}

async function seedTasks(db) {
  const items = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'lib', 'seed.json'), 'utf8'));
  const now = new Date().toISOString();
  const ids = await nextIds(db, 'tasks', items.length);
  const docs = items.map((o, i) => { const t = { id: ids[i], updated_at: now }; for (const f of FIELDS) t[f] = f === 'progress' ? Number(o.progress || 0) : (o[f] ?? ''); return t; });
  await db.collection('tasks').insertMany(docs);
  await log(db, null, `Imported ${items.length} items from the HFMS Website sheet (Dev Timeline and Full Scope)`);
}

export async function reseed() {
  const db = await getDb();
  await db.collection('tasks').deleteMany({}); await db.collection('activity').deleteMany({});
  await seedTasks(db);
}

export async function log(db, task, text, actor = '') {
  const id = await nextId(db, 'activity');
  await db.collection('activity').insertOne({ id, task_id: task?.id ?? null, code: task?.code ?? '', project: task?.project ?? '', at: new Date().toISOString(), text, actor });
}

/* ---------- reads ---------- */
const list = (db, c, sort) => db.collection(c).find({}, { projection: { _id: 0 } }).sort(sort).toArray();
export async function getAll() {
  const db = await getDb();
  const [tasks, projects, people, stages, parties, reminders] = await Promise.all([
    list(db, 'tasks', { project: 1, id: 1 }), list(db, 'projects', { sort: 1, name: 1 }), list(db, 'people', { name: 1 }),
    list(db, 'stages', { sort: 1, id: 1 }), list(db, 'parties', { id: 1 }), list(db, 'reminders', { due: 1, id: 1 })]);
  return { tasks, projects, people, stages, parties, reminders };
}
export async function listActivity(task) {
  const db = await getDb();
  const q = task ? { task_id: Number(task) } : {};
  return db.collection('activity').find(q, { projection: { _id: 0 } }).sort({ id: -1 }).limit(task ? 100 : 300).toArray();
}

/* ---------- tasks ---------- */
export async function createTask(body, actor) {
  const db = await getDb();
  if (!body.code) {
    const prefix = body.project === 'plan' ? 'DX' : body.project === 'scope' ? 'SX' : String(body.project).slice(0, 2).toUpperCase() + 'X';
    const n = await db.collection('tasks').countDocuments({ code: { $regex: `^${prefix}-` } });
    body.code = `${prefix}-${String(n + 1).padStart(2, '0')}`;
  }
  body.status ||= 'To do'; body.source ||= 'Dashboard';
  const t = { id: await nextId(db, 'tasks'), updated_at: new Date().toISOString() };
  for (const f of FIELDS) t[f] = f === 'progress' ? Number(body.progress || 0) : (body[f] ?? '');
  await db.collection('tasks').insertOne(t);
  await log(db, t, `Created ${t.type || 'task'}: ${t.requirement}`, actor);
  return strip(t);
}

const LABEL = { blocked_by: 'Blocked by', status: 'Status', due: 'Due date', start: 'Start date', owner: 'Owner', priority: 'Priority', progress: 'Progress', qc: 'QC', section: 'Section' };
export async function patchTask(id, body, actor = '') {
  const db = await getDb();
  const cur = await db.collection('tasks').findOne({ id: Number(id) }, { projection: { _id: 0 } });
  if (!cur) return null;
  if (body.status && body.progress === undefined) {
    const st = await db.collection('stages').findOne({ name: body.status });
    if (st && Number(st.done)) body.progress = 100;
  }
  const keys = Object.keys(body).filter(k => FIELDS.includes(k) && String(body[k] ?? '') !== String(cur[k] ?? ''));
  if (!keys.length) return cur;
  const set = Object.fromEntries(keys.map(k => [k, k === 'progress' ? Number(body[k] || 0) : (body[k] ?? '')]));
  set.updated_at = new Date().toISOString();
  await db.collection('tasks').updateOne({ id: cur.id }, { $set: set });
  const changes = keys.map(k => LABEL[k] ? `${LABEL[k]}: ${cur[k] || '(blank)'} → ${body[k] || '(blank)'}` : null).filter(Boolean);
  const other = keys.filter(k => !LABEL[k]);
  await log(db, cur, [...changes, ...(other.length ? [`Edited ${other.join(', ')}`] : [])].join('; '), actor);
  return { ...cur, ...set };
}
export async function deleteTask(id, actor = '', bulk = false) {
  const db = await getDb();
  const cur = await db.collection('tasks').findOne({ id: Number(id) }, { projection: { _id: 0 } });
  if (!cur) return false;
  await db.collection('tasks').deleteOne({ id: cur.id });
  await log(db, cur, `Deleted${bulk ? ' (bulk)' : ''}: ${cur.requirement}`, actor);
  return true;
}
export async function shiftTask(id, days, actor = '') {
  const db = await getDb();
  const cur = await db.collection('tasks').findOne({ id: Number(id) });
  if (!cur) return null;
  const sh = s => { if (!s) return s; const x = new Date(s + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + Number(days)); return x.toISOString().slice(0, 10); };
  return patchTask(id, { start: sh(cur.start), due: sh(cur.due) }, actor);
}

/* ---------- admin lists ---------- */
const KINDS = {
  projects: { text: true, cols: ['id', 'name', 'description', 'color', 'sort'] },
  people: { cols: ['name', 'role', 'email'] },
  stages: { cols: ['name', 'color', 'sort', 'done'], rename: 'status' },
  parties: { cols: ['name', 'color', 'description'], rename: 'blocked_by' },
  reminders: { cols: ['title', 'project', 'task_id', 'due', 'note', 'done', 'created_by'] },
};
const NUM = new Set(['sort', 'done', 'task_id']);
const val = (c, v) => NUM.has(c) ? (v === '' || v == null ? (c === 'task_id' ? null : 0) : Math.round(Number(v))) : (v ?? '');

export async function saveMeta(kind, body, actor) {
  const K = KINDS[kind]; if (!K) throw err('Unknown list', 404);
  const db = await getDb(); const col = db.collection(kind);
  const key = K.text ? body.id : Number(body.id);
  const exists = body.id != null && body.id !== '' && await col.findOne({ id: key });
  if (exists) {
    const cols = K.cols.filter(c => c !== 'id' && body[c] !== undefined);
    if (K.rename && body.name !== undefined && exists.name !== body.name) await db.collection('tasks').updateMany({ [K.rename]: exists.name }, { $set: { [K.rename]: body.name } });
    if (cols.length) await col.updateOne({ id: key }, { $set: Object.fromEntries(cols.map(c => [c, val(c, body[c])])) });
  } else {
    if (kind === 'reminders') body.created_by ||= actor;
    if (K.text && !body.id) throw err('Missing fields');
    const doc = { id: K.text ? body.id : await nextId(db, kind) };
    for (const c of K.cols) if (c !== 'id' && body[c] !== undefined) doc[c] = val(c, body[c]);
    await col.insertOne(doc);
    if (kind === 'reminders') await log(db, { id: doc.task_id ?? null, code: '', project: doc.project || '' }, `Reminder set for ${doc.due}: ${doc.title}`, actor);
  }
}
export async function deleteMeta(kind, id) {
  const K = KINDS[kind]; if (!K) throw err('Unknown list', 404);
  const db = await getDb(); const key = K.text ? id : Number(id);
  if (kind === 'projects') {
    const n = await db.collection('tasks').countDocuments({ project: id });
    if (n) throw err(`This project still has ${n} tasks. Move or delete them first.`);
  }
  if (kind === 'stages') {
    const st = await db.collection('stages').findOne({ id: key });
    const n = st ? await db.collection('tasks').countDocuments({ status: st.name }) : 0;
    if (n) throw err(`${n} tasks are in "${st.name}". Move them to another stage first.`);
  }
  await db.collection(kind).deleteOne({ id: key });
}
