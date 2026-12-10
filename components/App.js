'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Home as HomeIcon, KanbanSquare, CalendarDays, GanttChartSquare, Table2, OctagonAlert, History, Settings, Search, Plus, LogOut, Bell, Sparkles, ListTodo, Lock, Check, Trash2, X, ChevronDown } from 'lucide-react';
import { todayISO, isDone, isOverdue, Modal, Field, StageBadge, Avatar, fmt } from './ui';
import { HomeView, KanbanView, CalendarView, TimelineView, TrackerView, BlockersView, ActivityView } from './views';
import { AdminView } from './admin';

const LOGO = 'https://www.nexuses.in/assets/img/logo.webp';
export function Logo({ size = 26 }) {
  const [ok, setOk] = useState(true);
  return ok ? <img src={LOGO} alt="Nexuses" style={{ height: size }} onError={() => setOk(false)} /> : <span className="wm">Nexuses</span>;
}

const NAV = [
  ['home', 'Home', HomeIcon], ['kanban', 'Kanban', KanbanSquare], ['calendar', 'Calendar', CalendarDays],
  ['timeline', 'Timeline', GanttChartSquare], ['tracker', 'Tracker', Table2], ['blockers', 'Blockers', OctagonAlert], ['activity', 'Activity', History],
];

export default function App({ initialView = 'home' }) {
  const [session, setSession] = useState(null); // {name, pass}
  const [booted, setBooted] = useState(false);
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [view, setView] = useState(initialView);
  const [project, setProject] = useState('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);       // task in drawer
  const [create, setCreate] = useState(null);   // new task defaults
  const [remind, setRemind] = useState(null);   // new reminder defaults
  const [toast, setToast] = useState('');
  const [menu, setMenu] = useState(false);

  useEffect(() => { try { const s = JSON.parse(localStorage.getItem('hfms-session') || 'null'); if (s) setSession(s); } catch {} setBooted(true); }, []);
  useEffect(() => { const h = () => { const v = location.hash.slice(1); if (v) setView(v); }; h(); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h); }, []);
  const go = v => { setView(v); history.replaceState(null, '', (v === 'admin' ? '/admin' : '/') + (v !== 'admin' && v !== 'home' ? '#' + v : '')); };

  const flash = m => { setToast(m); setTimeout(() => setToast(''), 2400); };
  const api = useCallback(async (url, method = 'GET', body) => {
    const r = await fetch(url, { method, cache: 'no-store', headers: { 'content-type': 'application/json', authorization: `Bearer ${session?.token || ''}`, 'x-user': encodeURIComponent(session?.name || '') }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 401) { setSession(null); try { localStorage.removeItem('hfms-session'); } catch {} throw new Error('Signed out'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || r.statusText);
    return j;
  }, [session]);
  const load = useCallback(async () => { try { setData(await api('/api/tasks')); setErr(''); } catch (e) { if (e.message !== 'Signed out') setErr(e.message); } }, [api]);
  useEffect(() => { if (session) load(); }, [session, load]);
  useEffect(() => { const k = e => { if (e.key === 'Escape') { setOpen(null); setCreate(null); setRemind(null); setMenu(false); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);

  const act = {
    update: async (t, patch) => {
      setData(d => ({ ...d, tasks: d.tasks.map(x => x.id === t.id ? { ...x, ...patch } : x) }));
      try { const res = await api(`/api/tasks/${t.id}`, 'PATCH', patch); setData(d => ({ ...d, tasks: d.tasks.map(x => x.id === t.id ? res : x) })); if (open?.id === t.id) setOpen(res); return res; }
      catch (e) { flash(e.message); load(); }
    },
    create: async body => { try { const res = await api('/api/tasks', 'POST', body); setData(d => ({ ...d, tasks: [...d.tasks, res] })); flash(`Created ${res.code}`); return res; } catch (e) { flash(e.message); } },
    remove: async t => { if (!confirm(`Delete ${t.code}? This cannot be undone.`)) return; try { await api(`/api/tasks/${t.id}`, 'DELETE'); setData(d => ({ ...d, tasks: d.tasks.filter(x => x.id !== t.id) })); setOpen(null); flash(`Deleted ${t.code}`); } catch (e) { flash(e.message); } },
    bulk: async body => { try { await api('/api/tasks/bulk', 'POST', body); await load(); flash('Updated'); } catch (e) { flash(e.message); } },
    meta: async (kind, body) => { try { await api(`/api/meta/${kind}`, 'POST', body); await load(); return true; } catch (e) { flash(e.message); } },
    metaDel: async (kind, id) => { try { await api(`/api/meta/${kind}?id=${encodeURIComponent(id)}`, 'DELETE'); await load(); return true; } catch (e) { flash(e.message); } },
    open: setOpen, newTask: d => setCreate(d || {}), newReminder: d => setRemind(d || {}), flash, api, load, go,
  };

  if (!booted) return null;
  if (!session) return <Login onDone={s => { setSession(s); try { localStorage.setItem('hfms-session', JSON.stringify(s)); } catch {} }} />;
  if (err) return <div className="content"><div className="card bd">Could not load data: {err} <button className="btn sm" onClick={load}>Retry</button></div></div>;
  if (!data) return <div className="content muted">Loading…</div>;

  const { stages, parties, projects } = data;
  const scoped = data.tasks.filter(t => project === 'all' || t.project === project);
  const filtered = q ? scoped.filter(t => `${t.code} ${t.requirement} ${t.area} ${t.section} ${t.owner} ${t.roadblocks}`.toLowerCase().includes(q.toLowerCase())) : scoped;
  const reminders = data.reminders.filter(r => project === 'all' || !r.project || r.project === project);
  const ctx = { ...data, tasks: filtered, allTasks: data.tasks, reminders, project, setProject, session, act };
  const counts = { blockers: scoped.filter(t => t.blocked_by && !isDone(t, stages)).length, home: scoped.filter(t => isOverdue(t, stages)).length };

  return (
    <div className="shell">
      <aside className="side">
        <div className="logo"><Logo /><small>HFMS Website · Task tracker</small></div>
        {NAV.map(([id, label, Icon]) => <button key={id} className={`nav ${view === id ? 'on' : ''}`} onClick={() => go(id)}><Icon size={16} />{label}
          {id === 'blockers' && counts.blockers > 0 && <span className="count">{counts.blockers}</span>}
          {id === 'home' && counts.home > 0 && <span className="count" style={{ background: 'var(--red-bg)', color: 'var(--red-ink)' }}>{counts.home}</span>}</button>)}
        <div className="sidelabel">Projects</div>
        {[{ id: 'all', name: 'All projects', color: '#1a1f36' }, ...projects].map(p => <button key={p.id} className={`nav ${project === p.id ? 'on' : ''}`} onClick={() => setProject(p.id)}>
          <span className="pchip" style={{ background: p.color }} />{p.name}<span className="count">{p.id === 'all' ? data.tasks.length : data.tasks.filter(t => t.project === p.id).length}</span></button>)}
        <div className="sidelabel">Workspace</div>
        <button className={`nav ${view === 'admin' ? 'on' : ''}`} onClick={() => go('admin')}><Settings size={16} />Admin</button>
        <div className="sidefoot">
          <div className="me"><Avatar name={session.name} /><div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 600 }}>{session.name}</div><div className="small faint">{session.email || 'MongoDB'}</div></div>
            <button className="btn ghost icon" title="Sign out" onClick={() => { setSession(null); localStorage.removeItem('hfms-session'); }}><LogOut size={15} /></button></div>
        </div>
      </aside>
      <main className="main">
        <div className="topbar">
          <div className="search"><Search size={15} /><input placeholder="Search tasks, IDs, owners…" value={q} onChange={e => setQ(e.target.value)} />{q && <X size={14} style={{ cursor: 'pointer' }} onClick={() => setQ('')} />}</div>
          <div className="spacer" />
          <button className="btn" onClick={() => act.newReminder({})}><Bell size={15} />Reminder</button>
          <div style={{ position: 'relative' }}>
            <button className="btn primary" onClick={() => setMenu(m => !m)}><Plus size={15} />Create<ChevronDown size={14} /></button>
            {menu && <div className="menu" onMouseLeave={() => setMenu(false)}>
              <button onClick={() => { setMenu(false); act.newTask({ type: 'Task' }); }}><ListTodo size={15} />New task</button>
              <button onClick={() => { setMenu(false); act.newTask({ type: 'Feature' }); }}><Sparkles size={15} />New feature</button>
              <button onClick={() => { setMenu(false); act.newReminder({}); }}><Bell size={15} />New reminder</button>
            </div>}
          </div>
        </div>
        <div className="content">
          {view === 'home' && <HomeView {...ctx} />}
          {view === 'kanban' && <KanbanView {...ctx} />}
          {view === 'calendar' && <CalendarView {...ctx} />}
          {view === 'timeline' && <TimelineView {...ctx} />}
          {view === 'tracker' && <TrackerView {...ctx} />}
          {view === 'blockers' && <BlockersView {...ctx} />}
          {view === 'activity' && <ActivityView {...ctx} />}
          {view === 'admin' && <AdminView {...ctx} />}
        </div>
      </main>
      {open && <TaskDrawer task={data.tasks.find(t => t.id === open.id) || open} ctx={ctx} onClose={() => setOpen(null)} />}
      {create && <CreateModal init={create} ctx={ctx} onClose={() => setCreate(null)} />}
      {remind && <ReminderModal init={remind} ctx={ctx} onClose={() => setRemind(null)} />}
      {toast && <div className="toast"><Check size={15} />{toast}</div>}
    </div>
  );
}

function Login({ onDone }) {
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [pass, setPass] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async e => {
    e.preventDefault(); setBusy(true); setErr('');
    try {
      const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: pass }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) onDone({ name: name.trim() || j.name, email: j.email, token: j.token }); else setErr(j.error || 'Sign-in failed.');
    } catch { setErr('Could not reach the server.'); }
    setBusy(false);
  };
  return <div className="login">
    <form className="loginbox" onSubmit={submit}>
      <Logo size={30} />
      <h1 style={{ fontSize: 22, margin: '22px 0 4px' }}>Sign in to the task tracker</h1>
      <p className="muted" style={{ margin: '0 0 20px' }}>HFMS Website: from book page to community home.</p>
      <div style={{ display: 'grid', gap: 12 }}>
        <Field label="Username (email)"><input className="input" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} autoFocus /></Field>
        <Field label="Password"><input className="input" type="password" autoComplete="current-password" value={pass} onChange={e => setPass(e.target.value)} /></Field>
        <Field label="Your name (optional, shown in activity)"><input className="input" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Neeraj" /></Field>
        {err && <div className="small" style={{ color: 'var(--red-ink)' }}>{err}</div>}
        <button className="btn primary" style={{ height: 38, justifyContent: 'center' }} disabled={busy || !pass || !email}><Lock size={15} />{busy ? 'Checking…' : 'Sign in'}</button>
      </div>
    </form>
  </div>;
}

function TaskForm({ t, set, ctx, isNew }) {
  const { projects, stages, parties, people } = ctx;
  const sections = [...new Set(ctx.allTasks.filter(x => x.project === t.project).map(x => x.section).filter(Boolean))];
  return <div style={{ display: 'grid', gap: 14 }}>
    <div className="grid2">
      <Field label="Type"><div className="seg">{['Feature', 'Task'].map(x => <button type="button" key={x} className={t.type === x ? 'on' : ''} onClick={() => set('type', x)}>{x}</button>)}</div></Field>
      <Field label="Project"><select className="select input" value={t.project} disabled={!isNew} onChange={e => set('project', e.target.value)}>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
    </div>
    <Field label="Title / requirement"><textarea className="input" value={t.requirement || ''} onChange={e => set('requirement', e.target.value)} placeholder="What needs to be built or done?" /></Field>
    <div className="grid2">
      <Field label="Stage"><select className="input" value={t.status} onChange={e => set('status', e.target.value)}>{stages.map(s => <option key={s.id}>{s.name}</option>)}</select></Field>
      <Field label="Priority"><select className="input" value={t.priority || ''} onChange={e => set('priority', e.target.value)}><option value="">None</option>{['P1 High', 'P2 Medium', 'P3 Low'].map(p => <option key={p}>{p}</option>)}</select></Field>
      <Field label="Section"><input className="input" list="secs" value={t.section || ''} onChange={e => set('section', e.target.value)} /><datalist id="secs">{sections.map(s => <option key={s} value={s} />)}</datalist></Field>
      <Field label="ID (blank = auto)"><input className="input" value={t.code || ''} onChange={e => set('code', e.target.value)} /></Field>
      <Field label="Owner"><input className="input" list="ppl" value={t.owner || ''} onChange={e => set('owner', e.target.value)} /><datalist id="ppl">{people.map(p => <option key={p.id} value={p.name} />)}</datalist></Field>
      <Field label="QC"><input className="input" list="ppl" value={t.qc || ''} onChange={e => set('qc', e.target.value)} /></Field>
      <Field label="Start date"><input className="input" type="date" value={t.start || ''} onChange={e => set('start', e.target.value)} /></Field>
      <Field label="Due date"><input className="input" type="date" value={t.due || ''} onChange={e => set('due', e.target.value)} /></Field>
      <Field label="Waiting on (blocker)"><select className="input" value={t.blocked_by || ''} onChange={e => set('blocked_by', e.target.value)}><option value="">Nobody</option>{parties.map(p => <option key={p.id}>{p.name}</option>)}</select></Field>
      <Field label={`Progress: ${t.progress || 0}%`}><input type="range" min="0" max="100" step="5" value={t.progress || 0} onChange={e => set('progress', Number(e.target.value))} style={{ accentColor: 'var(--indigo)' }} /></Field>
    </div>
    <Field label="Roadblocks / open decisions"><textarea className="input" value={t.roadblocks || ''} onChange={e => set('roadblocks', e.target.value)} /></Field>
    {!isNew && <>
      <Field label="Dependencies"><textarea className="input" value={t.dependencies || ''} onChange={e => set('dependencies', e.target.value)} /></Field>
      <div className="grid2"><Field label="Depends on (IDs)"><input className="input" value={t.depends_on || ''} onChange={e => set('depends_on', e.target.value)} /></Field><Field label="Area"><input className="input" value={t.area || ''} onChange={e => set('area', e.target.value)} /></Field></div>
      <Field label="Risks"><textarea className="input" value={t.risks || ''} onChange={e => set('risks', e.target.value)} /></Field>
      <Field label="Developer remarks"><textarea className="input" value={t.remarks || ''} onChange={e => set('remarks', e.target.value)} /></Field>
      <Field label="UAT links"><textarea className="input" value={t.uat || ''} onChange={e => set('uat', e.target.value)} /></Field>
      {t.rsm_ref && <Field label="Feature brief"><textarea className="input" value={t.rsm_ref} onChange={e => set('rsm_ref', e.target.value)} /></Field>}
    </>}
  </div>;
}

function TaskDrawer({ task, ctx, onClose }) {
  const [t, setT] = useState(task); const [tab, setTab] = useState('details'); const [log, setLog] = useState(null);
  useEffect(() => setT(task), [task.id]); // eslint-disable-line
  useEffect(() => { if (tab === 'activity') ctx.act.api(`/api/activity?task=${task.id}`).then(setLog).catch(() => setLog([])); }, [tab, task.id]); // eslint-disable-line
  const set = (k, v) => setT(o => ({ ...o, [k]: v }));
  const dirty = JSON.stringify(t) !== JSON.stringify(task);
  const rems = ctx.reminders.filter(r => r.task_id === task.id);
  const proj = ctx.projects.find(p => p.id === task.project);
  return <div className="overlay" onMouseDown={onClose}>
    <div className="drawer" onMouseDown={e => e.stopPropagation()}>
      <div className="dh">
        <div className="row"><span className="code">{task.code}</span><span className="tag">{task.type || 'Task'}</span><span className="small faint">{proj?.name}</span><div className="spacer" /><button className="btn ghost icon" onClick={onClose}><X size={16} /></button></div>
        <h2 style={{ fontSize: 18, margin: '8px 0 10px', lineHeight: 1.35 }}>{task.requirement}</h2>
        <div className="row"><StageBadge name={task.status} stages={ctx.stages} />{task.due && <span className="small muted">Due {fmt(task.due, { day: 'numeric', month: 'short', year: 'numeric' })}</span>}{task.owner && <><Avatar name={task.owner} sm /><span className="small">{task.owner}</span></>}</div>
        <div className="tabs" style={{ margin: '14px 0 -19px' }}>{[['details', 'Details'], ['activity', 'Activity'], ['reminders', `Reminders (${rems.length})`]].map(([id, l]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{l}</button>)}</div>
      </div>
      <div className="db">
        {tab === 'details' && <>
          <TaskForm t={t} set={set} ctx={ctx} />
          {t.basis && <p className="small faint" style={{ marginTop: 14 }}>Date basis: {t.basis}. Source: {t.source}.{t.conformance ? ` Conformance at import: ${t.conformance}.` : ''}</p>}
        </>}
        {tab === 'activity' && (!log ? <p className="muted">Loading…</p> : !log.length ? <p className="muted">No changes yet.</p> :
          <div className="list">{log.map(a => <div key={a.id} className="li" style={{ cursor: 'default', alignItems: 'flex-start' }}><Avatar name={a.actor || 'System'} sm /><div style={{ flex: 1 }}><div>{a.text}</div><div className="small faint">{a.actor || 'System'} · {new Date(a.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</div></div></div>)}</div>)}
        {tab === 'reminders' && <>
          <button className="btn" onClick={() => ctx.act.newReminder({ task_id: task.id, project: task.project, title: `${task.code}: ${task.requirement.slice(0, 60)}`, due: task.due })}><Bell size={15} />Add reminder</button>
          <div className="list" style={{ marginTop: 12 }}>{rems.map(r => <div key={r.id} className="li" style={{ cursor: 'default' }}><Bell size={14} color="var(--amber)" /><span className="t">{r.title}</span><span className="due">{fmt(r.due)}</span></div>)}</div>
        </>}
      </div>
      <div className="df">
        <button className="btn danger" onClick={() => ctx.act.remove(task)}><Trash2 size={15} />Delete</button>
        <div className="spacer" />
        <button className="btn" onClick={onClose}>Close</button>
        <button className="btn primary" disabled={!dirty} onClick={async () => { const patch = {}; for (const k of Object.keys(t)) if (t[k] !== task[k]) patch[k] = t[k]; const r = await ctx.act.update(task, patch); if (r) ctx.act.flash(`Saved ${r.code}`); }}>Save changes</button>
      </div>
    </div>
  </div>;
}

function CreateModal({ init, ctx, onClose }) {
  const p = init.project || (ctx.project !== 'all' ? ctx.project : ctx.projects[0]?.id);
  const [t, setT] = useState({ type: 'Task', status: ctx.stages[0]?.name || 'To do', priority: 'P2 Medium', owner: ctx.session.name, start: todayISO(), progress: 0, ...init, project: p });
  const set = (k, v) => setT(o => ({ ...o, [k]: v }));
  return <Modal title={`New ${t.type === 'Feature' ? 'feature' : 'task'}`} onClose={onClose} wide
    footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!t.requirement} onClick={async () => { if (await ctx.act.create(t)) onClose(); }}><Plus size={15} />Create</button></>}>
    <TaskForm t={t} set={set} ctx={ctx} isNew />
  </Modal>;
}

function ReminderModal({ init, ctx, onClose }) {
  const [r, setR] = useState({ title: '', project: ctx.project !== 'all' ? ctx.project : '', due: todayISO(), note: '', task_id: null, ...init });
  const set = (k, v) => setR(o => ({ ...o, [k]: v }));
  const tasks = ctx.allTasks.filter(t => !r.project || t.project === r.project);
  return <Modal title="New reminder" onClose={onClose}
    footer={<><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!r.title || !r.due} onClick={async () => { if (await ctx.act.meta('reminders', r)) { ctx.act.flash('Reminder added'); onClose(); } }}><Bell size={15} />Save reminder</button></>}>
    <div style={{ display: 'grid', gap: 14 }}>
      <Field label="Reminder"><input className="input" value={r.title} onChange={e => set('title', e.target.value)} placeholder="e.g. Chase HFMS for the audiobook buy links" autoFocus /></Field>
      <div className="grid2">
        <Field label="Date"><input className="input" type="date" value={r.due} onChange={e => set('due', e.target.value)} /></Field>
        <Field label="Project"><select className="input" value={r.project} onChange={e => set('project', e.target.value)}><option value="">All projects</option>{ctx.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
      </div>
      <Field label="Linked task (optional)"><select className="input" value={r.task_id ?? ''} onChange={e => { const id = e.target.value ? Number(e.target.value) : null; const tk = tasks.find(x => x.id === id); setR(o => ({ ...o, task_id: id, ...(tk && !o.title ? { title: `${tk.code}: ${tk.requirement.slice(0, 60)}` } : {}), ...(tk?.due && !init.due ? { due: tk.due } : {}) })); }}>
        <option value="">None</option>{tasks.map(t => <option key={t.id} value={t.id}>{t.code} · {t.requirement.slice(0, 70)}</option>)}</select></Field>
      <Field label="Note"><textarea className="input" value={r.note} onChange={e => set('note', e.target.value)} /></Field>
    </div>
  </Modal>;
}
