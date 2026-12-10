'use client';
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Bell, CalendarClock, ChevronLeft, ChevronRight, Clock, Flag, GripVertical, MoreHorizontal, Plus, Sparkles, Target, TrendingUp, OctagonAlert, Check, Pencil, Trash2, Download, Layers, Users } from 'lucide-react';
import { todayISO, addDays, diffDays, fmt, isDone, isOverdue, StageBadge, PartyBadge, Avatar, DueLabel, StageBar, Bar, Empty, DAY, Modal, Field } from './ui';

const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
function TaskRow({ t, stages, act, right }) {
  return <div className="li" onClick={() => act.open(t)}>
    <span className="dot" style={{ width: 8, height: 8, borderRadius: 3, background: stages.find(s => s.name === t.status)?.color || '#a3acba', flex: 'none' }} />
    <span className="code" style={{ width: 52 }}>{t.code}</span>
    <span className="t">{t.requirement}</span>
    {right ?? <><StageBadge name={t.status} stages={stages} /><DueLabel t={t} stages={stages} /></>}
  </div>;
}
function planWindow(tasks) {
  const ds = tasks.flatMap(t => [t.start, t.due]).filter(Boolean).sort();
  return ds.length ? [ds[0], ds[ds.length - 1]] : [todayISO(), todayISO()];
}

/* ---------------- HOME ---------------- */
export function HomeView({ tasks, stages, parties, projects, reminders, session, act, project, allTasks }) {
  const t0 = todayISO(); const in7 = addDays(t0, 7); const in30 = addDays(t0, 30);
  const open = tasks.filter(t => !isDone(t, stages));
  const overdue = open.filter(t => t.due && t.due < t0).sort((a, b) => a.due.localeCompare(b.due));
  const dueSoon = open.filter(t => t.due && t.due >= t0 && t.due <= in7).sort((a, b) => a.due.localeCompare(b.due));
  const upcoming = open.filter(t => t.due && t.due > in7 && t.due <= in30).sort((a, b) => a.due.localeCompare(b.due));
  const newPending = [...open].filter(t => t.status === (stages[0]?.name || 'To do')).sort((a, b) => b.id - a.id).slice(0, 8);
  const rems = reminders.filter(r => !r.done && r.due <= in30).sort((a, b) => a.due.localeCompare(b.due));
  const projs = project === 'all' ? projects : projects.filter(p => p.id === project);
  const st = s => tasks.filter(t => t.status === s).length;
  const doneN = tasks.filter(t => isDone(t, stages)).length;
  const stats = [
    ['Total items', tasks.length, Layers, 'tracker'], ['Done', doneN, Check, 'kanban'], ['Overdue', overdue.length, AlertTriangle, 'tracker'],
    ['Due in 7 days', dueSoon.length, Clock, 'calendar'], ['Blocked / waiting', open.filter(t => t.blocked_by).length, OctagonAlert, 'blockers'], ['Reminders (30 days)', rems.length, Bell, 'calendar']];
  return <>
    <div className="pagehead"><div><h1>{greet()}, {session.name.split(' ')[0]}</h1><p>{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · here is what is due and what is coming up.</p></div>
      <div className="row"><button className="btn" onClick={() => act.newTask({ type: 'Feature' })}><Sparkles size={15} />New feature</button><button className="btn primary" onClick={() => act.newTask({ type: 'Task' })}><Plus size={15} />New task</button></div></div>
    <div className="stats">{stats.map(([k, v, I, go]) => <div key={k} className="card stat" onClick={() => act.go(go)}><div className="k"><I size={14} />{k}</div><div className="v num" style={k === 'Overdue' && v ? { color: 'var(--red-ink)' } : null}>{v}</div></div>)}</div>

    <div className="grid3" style={{ gridTemplateColumns: `repeat(${Math.min(projs.length, 3)},1fr)`, marginBottom: 16 }}>
      {projs.map(p => { const xs = allTasks.filter(t => t.project === p.id); const d = xs.filter(t => isDone(t, stages)).length; const pct = xs.length ? Math.round(d / xs.length * 100) : 0;
        const avg = xs.length ? Math.round(xs.reduce((s, t) => s + (Number(t.progress) || 0), 0) / xs.length) : 0;
        const [a, b] = planWindow(xs); const span = Math.max(1, diffDays(a, b)); const el = Math.max(0, Math.min(100, diffDays(a, t0) / span * 100));
        return <div key={p.id} className="card"><div className="hd"><span className="pchip" style={{ background: p.color }} /><h3>{p.name}</h3><div className="spacer" /><span className="small muted">{xs.length} items</span></div>
          <div className="bd" style={{ display: 'grid', gap: 12 }}>
            <div className="row"><span style={{ fontSize: 30, fontWeight: 600, letterSpacing: -.5 }} className="num">{pct}%</span><span className="muted small">items done<br />{avg}% weighted progress</span></div>
            <StageBar tasks={xs} stages={stages} lg />
            <div className="legend" style={{ margin: 0 }}>{stages.map(s => <span key={s.id}><i style={{ background: s.color }} />{s.name} {xs.filter(t => t.status === s.name).length}</span>)}</div>
            <div><div className="row small muted" style={{ marginBottom: 6 }}><CalendarClock size={13} />Plan {fmt(a)} → {fmt(b)}<div className="spacer" />{Math.round(el)}% of time used</div><Bar value={el} color={el > pct + 15 ? 'var(--amber)' : 'var(--indigo)'} thin /></div>
          </div></div>; })}
    </div>

    <div className="grid2" style={{ marginBottom: 16 }}>
      <div className="card"><div className="hd"><AlertTriangle size={15} color="var(--red)" /><h3>Due now</h3><span className="small muted">overdue and next 7 days</span><div className="spacer" /><button className="btn sm ghost" onClick={() => act.go('calendar')}>Calendar</button></div>
        <div className="list">{[...overdue, ...dueSoon].slice(0, 12).map(t => <TaskRow key={t.id} t={t} stages={stages} act={act} />)}{!overdue.length && !dueSoon.length && <Empty>Nothing due this week.</Empty>}</div></div>
      <div className="card"><div className="hd"><TrendingUp size={15} color="var(--indigo)" /><h3>Upcoming</h3><span className="small muted">next 8 to 30 days</span></div>
        <div className="list">{upcoming.slice(0, 12).map(t => <TaskRow key={t.id} t={t} stages={stages} act={act} />)}{!upcoming.length && <Empty>Nothing scheduled in this window.</Empty>}</div></div>
      <div className="card"><div className="hd"><Sparkles size={15} color="var(--blue)" /><h3>New and pending</h3><span className="small muted">not started yet</span><div className="spacer" /><button className="btn sm" onClick={() => act.newTask({})}><Plus size={14} />Add</button></div>
        <div className="list">{newPending.map(t => <TaskRow key={t.id} t={t} stages={stages} act={act} right={<><span className="tag">{t.type || 'Task'}</span><DueLabel t={t} stages={stages} /></>} />)}{!newPending.length && <Empty>No pending items.</Empty>}</div></div>
      <div className="card"><div className="hd"><Bell size={15} color="var(--amber)" /><h3>Reminders</h3><div className="spacer" /><button className="btn sm" onClick={() => act.newReminder({})}><Plus size={14} />Add</button></div>
        <div className="list">{rems.map(r => <ReminderRow key={r.id} r={r} act={act} allTasks={allTasks} />)}{!rems.length && <Empty>No reminders in the next 30 days.</Empty>}</div></div>
    </div>

    <div className="card"><div className="hd"><OctagonAlert size={15} color="var(--red)" /><h3>Blockers by party</h3><div className="spacer" /><button className="btn sm ghost" onClick={() => act.go('blockers')}>Open blockers view</button></div>
      <div className="bd" style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.max(parties.length, 1)},1fr)`, gap: 12 }}>
        {parties.map(p => { const xs = open.filter(t => t.blocked_by === p.name); return <div key={p.id} style={{ border: '1px solid var(--line-2)', borderRadius: 8, padding: 12, cursor: 'pointer' }} onClick={() => act.go('blockers')}>
          <div className="row"><span className="pchip" style={{ background: p.color }} /><b>{p.name}</b><div className="spacer" /><span style={{ fontSize: 22, fontWeight: 600 }} className="num">{xs.length}</span></div>
          <div className="small muted" style={{ marginTop: 4 }}>{xs.slice(0, 3).map(t => t.code).join(', ') || 'Nothing waiting'}{xs.length > 3 ? '…' : ''}</div></div>; })}
      </div></div>
  </>;
}
function ReminderRow({ r, act, allTasks }) {
  const t0 = todayISO(); const tk = allTasks.find(t => t.id === r.task_id);
  return <div className="li" onClick={() => tk && act.open(tk)} style={{ opacity: r.done ? .55 : 1 }}>
    <button className="btn ghost icon sm" title={r.done ? 'Reopen' : 'Mark done'} onClick={e => { e.stopPropagation(); act.meta('reminders', { id: r.id, done: r.done ? 0 : 1 }); }}>{r.done ? <Check size={14} color="var(--green)" /> : <Bell size={14} color="var(--amber)" />}</button>
    <span className="t" style={{ textDecoration: r.done ? 'line-through' : 'none' }}>{r.title}</span>
    <span className={`due ${!r.done && r.due < t0 ? 'over' : ''}`}>{fmt(r.due)}</span>
  </div>;
}

/* ---------------- KANBAN ---------------- */
export function KanbanView({ tasks, stages, parties, act, project, projects }) {
  const [lane, setLane] = useState('none'); const [over, setOver] = useState(''); const [adding, setAdding] = useState(''); const [title, setTitle] = useState('');
  const [editStage, setEditStage] = useState(null);
  const lanes = lane === 'none' ? [['', tasks]] : [...new Set(tasks.map(t => (lane === 'party' ? t.blocked_by || 'No blocker' : t[lane]) || '—'))].map(k => [k, tasks.filter(t => ((lane === 'party' ? t.blocked_by || 'No blocker' : t[lane]) || '—') === k)]);
  const drop = (e, s, laneKey) => {
    e.preventDefault(); setOver(''); const id = Number(e.dataTransfer.getData('text/plain')); const t = tasks.find(x => x.id === id);
    if (!t) return; const patch = {}; if (t.status !== s.name) patch.status = s.name;
    if (lane === 'owner' && laneKey && laneKey !== '—' && t.owner !== laneKey) patch.owner = laneKey;
    if (lane === 'party' && laneKey) { const v = laneKey === 'No blocker' ? '' : laneKey; if ((t.blocked_by || '') !== v) patch.blocked_by = v; }
    if (Object.keys(patch).length) act.update(t, patch);
  };
  const quickAdd = async (s, laneKey) => {
    if (!title.trim()) return setAdding('');
    const extra = lane === 'section' ? { section: laneKey } : lane === 'owner' ? { owner: laneKey } : lane === 'party' && laneKey !== 'No blocker' ? { blocked_by: laneKey } : {};
    await act.create({ requirement: title.trim(), status: s.name, type: 'Task', project: project !== 'all' ? project : (projects[0]?.id || 'plan'), progress: s.done ? 100 : 0, ...extra });
    setTitle(''); setAdding('');
  };
  return <>
    <div className="pagehead"><div><h1>Kanban</h1><p>Drag cards between stages. Add stages, rename them or change their colour from the column menu.</p></div>
      <div className="row"><span className="small muted">Swimlanes</span><div className="seg">{[['none', 'None'], ['section', 'Feature area'], ['owner', 'Owner'], ['party', 'Blocker']].map(([k, l]) => <button key={k} className={lane === k ? 'on' : ''} onClick={() => setLane(k)}>{l}</button>)}</div></div></div>
    {lanes.map(([lk, xs]) => <div key={lk} className="lane">
      {lane !== 'none' && <div className="lanehead">{lane === 'owner' && lk !== '—' && <Avatar name={lk} sm />}{lk}<span className="small faint">{xs.length}</span></div>}
      <div className="board">
        {stages.map(s => { const col = xs.filter(t => t.status === s.name); const key = `${lk}|${s.name}`;
          return <div key={s.id} className={`kcol ${over === key ? 'drag' : ''}`} onDragOver={e => { e.preventDefault(); setOver(key); }} onDragLeave={() => setOver('')} onDrop={e => drop(e, s, lk)}>
            <div className="khead"><span className="pchip" style={{ background: s.color }} /><span className="name">{s.name}</span><span className="n">{col.length}</span><div className="spacer" />
              {lane === 'none' && <button className="btn ghost icon sm" title="Edit stage" onClick={() => setEditStage(s)}><MoreHorizontal size={15} /></button>}</div>
            <div className="kbody">{col.map(t => <KCard key={t.id} t={t} stages={stages} act={act} />)}</div>
            {adding === key ? <div style={{ padding: '0 8px 10px' }}><input className="input" autoFocus value={title} placeholder="Task title, then Enter" onChange={e => setTitle(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') quickAdd(s, lk); if (e.key === 'Escape') setAdding(''); }} onBlur={() => quickAdd(s, lk)} /></div>
              : <button className="kadd" onClick={() => { setAdding(key); setTitle(''); }}><Plus size={14} />Add task</button>}
          </div>; })}
        {lane === 'none' && <button className="addcol" onClick={() => setEditStage({ name: '', color: '#8792a2', sort: (stages.at(-1)?.sort || 0) + 1, done: 0 })}><Plus size={15} />Add stage</button>}
      </div></div>)}
    {editStage && <StageModal s={editStage} act={act} onClose={() => setEditStage(null)} />}
  </>;
}
function KCard({ t, stages, act }) {
  return <div className="kcard" draggable onDragStart={e => e.dataTransfer.setData('text/plain', String(t.id))} onClick={() => act.open(t)}>
    <div className="row"><span className="code">{t.code}</span><span className="tag">{t.type || 'Task'}</span><div className="spacer" />{t.priority && <span className="small" style={{ color: t.priority.startsWith('P1') ? 'var(--red-ink)' : 'var(--mute)', display: 'flex', gap: 3, alignItems: 'center' }}><Flag size={11} />{t.priority.split(' ')[0]}</span>}</div>
    <div className="title">{t.requirement}</div>
    <div className="meta">{t.owner && <Avatar name={t.owner} sm />}<span>{t.owner}</span><div className="spacer" /><DueLabel t={t} stages={stages} /></div>
    <div style={{ marginTop: 8 }}><Bar value={t.progress || 0} thin color={stages.find(s => s.name === t.status)?.color} /></div>
    {t.blocked_by && !isDone(t, stages) && <div className="blk"><OctagonAlert size={12} style={{ flex: 'none', marginTop: 1 }} />Waiting on {t.blocked_by}</div>}
  </div>;
}
export function StageModal({ s, act, onClose }) {
  const [v, setV] = useState(s); const set = (k, x) => setV(o => ({ ...o, [k]: x }));
  return <Modal title={s.id ? `Edit stage: ${s.name}` : 'New stage'} onClose={onClose} footer={<>
    {s.id && <button className="btn danger" style={{ marginRight: 'auto' }} onClick={async () => { if (confirm(`Delete stage "${s.name}"?`) && await act.metaDel('stages', s.id)) onClose(); }}><Trash2 size={15} />Delete</button>}
    <button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!v.name} onClick={async () => { if (await act.meta('stages', v)) { act.flash('Stage saved'); onClose(); } }}>Save</button></>}>
    <div style={{ display: 'grid', gap: 14 }}>
      <Field label="Stage name"><input className="input" value={v.name} onChange={e => set('name', e.target.value)} autoFocus /></Field>
      <div className="grid2"><Field label="Colour"><input type="color" className="swatch" value={v.color} onChange={e => set('color', e.target.value)} /></Field>
        <Field label="Order"><input className="input" type="number" value={v.sort} onChange={e => set('sort', Number(e.target.value))} /></Field></div>
      <label className="row"><input type="checkbox" checked={!!Number(v.done)} onChange={e => set('done', e.target.checked ? 1 : 0)} />Counts as complete (sets progress to 100%)</label>
      {s.id && <p className="small muted" style={{ margin: 0 }}>Renaming a stage moves every task in it to the new name.</p>}
    </div>
  </Modal>;
}

/* ---------------- CALENDAR ---------------- */
export function CalendarView({ tasks, stages, reminders, act, allTasks }) {
  const t0 = todayISO();
  const [month, setMonth] = useState(t0.slice(0, 7)); const [sel, setSel] = useState(t0);
  const [y, m] = month.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)); const startOffset = (first.getUTCDay() + 6) % 7; // Monday start
  const gridStart = addDays(first.toISOString().slice(0, 10), -startOffset);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const byDay = useMemo(() => { const m = {}; for (const t of tasks) if (t.due) (m[t.due] ||= { t: [], r: [] }).t.push(t); for (const r of reminders) if (r.due) (m[r.due] ||= { t: [], r: [] }).r.push(r); return m; }, [tasks, reminders]);
  const shift = n => { const d = new Date(Date.UTC(y, m - 1 + n, 1)); setMonth(d.toISOString().slice(0, 7)); };
  const doneN = tasks.filter(t => isDone(t, stages)).length; const pct = tasks.length ? Math.round(doneN / tasks.length * 100) : 0;
  const [a, b] = planWindow(tasks); const el = Math.max(0, Math.min(100, diffDays(a, t0) / Math.max(1, diffDays(a, b)) * 100));
  const monthTasks = tasks.filter(t => t.due?.startsWith(month)); const mDone = monthTasks.filter(t => isDone(t, stages)).length;
  const selItems = byDay[sel] || { t: [], r: [] };
  const upcoming = tasks.filter(t => t.due && t.due >= t0 && t.due <= addDays(t0, 14) && !isDone(t, stages)).sort((x, z) => x.due.localeCompare(z.due));
  return <>
    <div className="pagehead"><div><h1>Calendar</h1><p>Due dates and reminders by day. Click a day to see what is due.</p></div>
      <div className="row"><button className="btn" onClick={() => act.newReminder({ due: sel })}><Bell size={15} />Reminder on {fmt(sel)}</button><button className="btn primary" onClick={() => act.newTask({ due: sel })}><Plus size={15} />Task due {fmt(sel)}</button></div></div>
    <div className="card" style={{ marginBottom: 16 }}><div className="bd" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 24 }}>
      <div><div className="row small muted" style={{ marginBottom: 6 }}><Target size={13} />Overall completion<div className="spacer" /><b className="num" style={{ color: 'var(--ink)' }}>{pct}%</b></div><StageBar tasks={tasks} stages={stages} lg /><div className="small faint" style={{ marginTop: 6 }}>{doneN} of {tasks.length} items in a completed stage</div></div>
      <div><div className="row small muted" style={{ marginBottom: 6 }}><CalendarClock size={13} />Where we are in the plan<div className="spacer" /><b className="num" style={{ color: 'var(--ink)' }}>{Math.round(el)}%</b></div>
        <div style={{ position: 'relative' }}><Bar value={el} color="var(--indigo)" /><div style={{ position: 'absolute', left: `${pct}%`, top: -3, width: 2, height: 14, background: 'var(--green)' }} title="Completion" /></div>
        <div className="small faint" style={{ marginTop: 6 }}>{fmt(a)} → {fmt(b, { day: 'numeric', month: 'short', year: 'numeric' })} · green tick = completion</div></div>
      <div><div className="row small muted" style={{ marginBottom: 6 }}><CalendarClock size={13} />{first.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })} due items<div className="spacer" /><b className="num" style={{ color: 'var(--ink)' }}>{mDone}/{monthTasks.length}</b></div><Bar value={monthTasks.length ? mDone / monthTasks.length * 100 : 0} color="var(--green)" /><div className="small faint" style={{ marginTop: 6 }}>{monthTasks.filter(t => isOverdue(t, stages)).length} overdue this month</div></div>
    </div></div>
    <div className="calwrap">
      <div className="cal">
        <div className="row" style={{ padding: '10px 12px', borderBottom: '1px solid var(--line-2)' }}>
          <b style={{ fontSize: 16 }}>{first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><div className="spacer" />
          <button className="btn sm" onClick={() => { setMonth(t0.slice(0, 7)); setSel(t0); }}>Today</button><button className="btn sm icon" onClick={() => shift(-1)}><ChevronLeft size={15} /></button><button className="btn sm icon" onClick={() => shift(1)}><ChevronRight size={15} /></button></div>
        <div className="calgrid">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <div key={d} className="dow">{d}</div>)}
          {days.map(d => { const it = byDay[d] || { t: [], r: [] }; const wd = new Date(d + 'T00:00:00Z').getUTCDay(); const all = [...it.r.map(r => ({ r })), ...it.t.map(t => ({ t }))];
            return <div key={d} className={`day ${d.slice(0, 7) !== month ? 'out' : ''} ${d === t0 ? 'today' : ''} ${d === sel ? 'sel' : ''} ${wd === 5 || wd === 6 ? 'wk' : ''}`} onClick={() => setSel(d)}>
              <div className="row"><span className="dn">{Number(d.slice(8))}</span>{it.t.some(t => isOverdue(t, stages)) && <AlertTriangle size={12} color="var(--red)" />}</div>
              {all.slice(0, 3).map((x, i) => x.r ? <div key={'r' + x.r.id} className="chip rem"><Bell size={10} />{x.r.title}</div>
                : <div key={x.t.id} className="chip" style={{ background: (stages.find(s => s.name === x.t.status)?.color || '#a3acba') + '22', color: 'var(--ink-2)' }} onClick={e => { e.stopPropagation(); act.open(x.t); }}><span style={{ width: 6, height: 6, borderRadius: 2, background: stages.find(s => s.name === x.t.status)?.color, flex: 'none' }} />{x.t.code} {x.t.requirement}</div>)}
              {all.length > 3 && <span className="more">+{all.length - 3} more</span>}
            </div>; })}
        </div>
      </div>
      <div style={{ display: 'grid', gap: 16, alignContent: 'start', gridTemplateColumns: 'minmax(0,1fr)' }}>
        <div className="card"><div className="hd"><h3>{fmt(sel, { weekday: 'long', day: 'numeric', month: 'long' })}</h3></div>
          <div className="list">{selItems.r.map(r => <ReminderRow key={'r' + r.id} r={r} act={act} allTasks={allTasks} />)}
            {selItems.t.map(t => <div key={t.id} className="li" onClick={() => act.open(t)} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
              <div className="row"><span className="code">{t.code}</span><span className="t" style={{ flex: 1 }}>{t.requirement}</span></div>
              <div className="row"><StageBadge name={t.status} stages={stages} /><div className="spacer" /><span className="small muted num">{t.progress || 0}%</span></div>
              <Bar value={t.progress || 0} thin color={stages.find(s => s.name === t.status)?.color} /></div>)}
            {!selItems.t.length && !selItems.r.length && <Empty>Nothing due on this day.</Empty>}</div></div>
        <div className="card"><div className="hd"><TrendingUp size={15} /><h3>Next 14 days</h3></div>
          <div className="list">{upcoming.slice(0, 10).map(t => <TaskRow key={t.id} t={t} stages={stages} act={act} right={<DueLabel t={t} stages={stages} />} />)}{!upcoming.length && <Empty>Nothing due.</Empty>}</div></div>
      </div>
    </div>
  </>;
}

/* ---------------- TIMELINE (GANTT) ---------------- */
export function TimelineView({ tasks, stages, reminders, act }) {
  const [group, setGroup] = useState('section');
  const dated = tasks.filter(t => t.start && t.due);
  if (!dated.length) return <><div className="pagehead"><div><h1>Timeline</h1></div></div><Empty>No dated items for this filter.</Empty></>;
  const t0 = todayISO();
  const minD = [t0, ...dated.map(t => t.start)].sort()[0]; const maxD = dated.map(t => t.due).sort().at(-1);
  const start = addDays(minD, -1); const days = diffDays(start, maxD) + 3; const W = days > 50 ? 18 : 28;
  const x = d => diffDays(start, d) * W; const width = days * W;
  const dayList = Array.from({ length: days }, (_, i) => addDays(start, i));
  const groups = [...new Set(dated.map(t => (group === 'project' ? t.project : t[group]) || '—'))];
  const rems = reminders.filter(r => r.due >= start && r.due <= addDays(start, days));
  const grid = <>{dayList.map((d, i) => { const wd = new Date(d + 'T00:00:00Z').getUTCDay(); return <div key={i} className={`gday ${wd === 5 || wd === 6 ? 'wk' : ''}`} style={{ left: i * W, width: W }} />; })}
    <div className="todayline" style={{ left: x(t0) + W / 2 }} />{rems.map(r => <div key={r.id} className="remline" style={{ left: x(r.due) + W / 2 }} />)}</>;
  return <>
    <div className="pagehead"><div><h1>Timeline</h1><p>Gantt view of start and due dates. Dashed amber lines are reminders.</p></div>
      <div className="row"><span className="small muted">Group by</span><div className="seg">{[['section', 'Feature area'], ['owner', 'Owner'], ['status', 'Stage'], ['project', 'Project']].map(([k, l]) => <button key={k} className={group === k ? 'on' : ''} onClick={() => setGroup(k)}>{l}</button>)}</div></div></div>
    <div className="legend">{stages.map(s => <span key={s.id}><i style={{ background: s.color }} />{s.name}</span>)}<span><i style={{ background: 'var(--indigo)', width: 3 }} />Today</span><span><Bell size={11} color="var(--amber)" /> Reminder</span><span>Shaded: Friday and Saturday</span></div>
    <div className="gantt">
      <div className="grow ghead">
        <div className="glabel">Feature</div>
        <div className="gcells" style={{ width, height: 40 }}>
          {dayList.map((d, i) => { const dd = Number(d.slice(8)); return <div key={i} style={{ position: 'absolute', left: i * W, width: W, textAlign: 'center', fontSize: 10, color: d === t0 ? 'var(--indigo)' : 'var(--mute)', fontWeight: d === t0 ? 700 : 500 }}>
            {((i === 0 && dd <= 24) || dd === 1) && <div style={{ position: 'absolute', left: 3, top: 3, whiteSpace: 'nowrap', fontWeight: 700, color: 'var(--ink-2)' }}>{fmt(d, { month: 'short', year: 'numeric' })}</div>}
            <div style={{ marginTop: 21 }}>{W >= 24 || dd % 2 ? dd : ''}</div></div>; })}
          {rems.map(r => <span key={r.id} className="remflag" style={{ left: x(r.due) + W / 2 }} title={`${fmt(r.due)} · ${r.title}`}><Bell size={11} /></span>)}
        </div>
      </div>
      {groups.map(g => <div key={g}>
        <div className="grow gsec"><div className="glabel">{g}</div><div className="gcells" style={{ width }}>{grid}</div></div>
        {dated.filter(t => ((group === 'project' ? t.project : t[group]) || '—') === g).sort((p, q) => p.start.localeCompare(q.start)).map(t => { const c = stages.find(s => s.name === t.status)?.color || '#a3acba';
          return <div className="grow" key={t.id}>
            <div className="glabel" onClick={() => act.open(t)} title={t.requirement}><span className="code" style={{ width: 46, flex: 'none' }}>{t.code}</span><span className="t">{t.requirement}</span></div>
            <div className="gcells" style={{ width }}>{grid}
              <div className="gbar" onClick={() => act.open(t)} title={`${t.code} · ${t.status} · ${fmt(t.start)} → ${fmt(t.due)} · ${t.progress || 0}%`}
                style={{ left: x(t.start) + 2, width: Math.max(W - 4, x(t.due) - x(t.start) + W - 4), background: c, boxShadow: isOverdue(t, stages) ? '0 0 0 2px var(--red)' : 'none' }}>
                <span className="fill" style={{ width: `${t.progress || 0}%`, right: 'auto' }} /><span style={{ position: 'relative' }}>{t.progress ? `${t.progress}%` : ''}</span></div></div>
          </div>; })}
      </div>)}
    </div>
    {tasks.length > dated.length && <p className="small muted">{tasks.length - dated.length} items have no dates (mostly completed items) and are not drawn.</p>}
  </>;
}

/* ---------------- TRACKER (table + bulk edit) ---------------- */
export function TrackerView({ tasks, stages, parties, people, act, embedded }) {
  const [sel, setSel] = useState(new Set()); const [fStage, setFStage] = useState(''); const [fParty, setFParty] = useState(''); const [shift, setShift] = useState(7);
  const rows = tasks.filter(t => (!fStage || (fStage === '__over' ? isOverdue(t, stages) : t.status === fStage)) && (!fParty || t.blocked_by === fParty));
  const toggle = id => setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const ids = [...sel];
  const bulk = body => { act.bulk({ ids, ...body }); };
  return <>
    {!embedded && <div className="pagehead"><div><h1>Tracker</h1><p>Edit any cell inline. Select rows to update many at once.</p></div>
      <div className="row"><a className="btn" href="/api/export/xlsx" onClick={e => { e.preventDefault(); downloadXlsx(act); }}><Download size={15} />Export to Excel</a><button className="btn primary" onClick={() => act.newTask({})}><Plus size={15} />New task</button></div></div>}
    <div className="row" style={{ marginBottom: 12 }}>
      <select className="input" style={{ width: 190 }} value={fStage} onChange={e => setFStage(e.target.value)}><option value="">All stages</option>{stages.map(s => <option key={s.id}>{s.name}</option>)}<option value="__over">Overdue</option></select>
      <select className="input" style={{ width: 190 }} value={fParty} onChange={e => setFParty(e.target.value)}><option value="">Any blocker</option>{parties.map(p => <option key={p.id}>{p.name}</option>)}</select>
      <span className="small muted">{rows.length} items</span>
    </div>
    <div className="tablewrap">
      <table className="tbl"><thead><tr>
        <th style={{ width: 30 }}><input type="checkbox" checked={rows.length > 0 && rows.every(r => sel.has(r.id))} onChange={e => setSel(e.target.checked ? new Set(rows.map(r => r.id)) : new Set())} /></th>
        <th>ID</th><th>Requirement</th><th>Type</th><th>Stage</th><th>Priority</th><th>Owner</th><th>Start</th><th>Due</th><th>Progress</th><th>Waiting on</th><th>Section</th></tr></thead>
        <tbody>{rows.map(t => <tr key={t.id} className={sel.has(t.id) ? 'sel' : ''}>
          <td><input type="checkbox" checked={sel.has(t.id)} onChange={() => toggle(t.id)} /></td>
          <td className="code" style={{ cursor: 'pointer' }} onClick={() => act.open(t)}>{t.code}</td>
          <td style={{ minWidth: 280, cursor: 'pointer' }} onClick={() => act.open(t)}>{t.requirement}</td>
          <td><select className="cellin" value={t.type || 'Task'} onChange={e => act.update(t, { type: e.target.value })}><option>Feature</option><option>Task</option></select></td>
          <td><select className="cellin" value={t.status} onChange={e => act.update(t, { status: e.target.value })} style={{ color: stages.find(s => s.name === t.status)?.color, fontWeight: 600 }}>{stages.map(s => <option key={s.id}>{s.name}</option>)}</select></td>
          <td><select className="cellin" value={t.priority || ''} onChange={e => act.update(t, { priority: e.target.value })}><option value="">—</option>{['P1 High', 'P2 Medium', 'P3 Low'].map(p => <option key={p}>{p}</option>)}</select></td>
          <td><select className="cellin" value={t.owner || ''} onChange={e => act.update(t, { owner: e.target.value })}><option value="">—</option>{[...new Set([...people.map(p => p.name), t.owner].filter(Boolean))].map(p => <option key={p}>{p}</option>)}</select></td>
          <td><input className="cellin" type="date" value={t.start || ''} onChange={e => act.update(t, { start: e.target.value })} /></td>
          <td><input className="cellin" type="date" value={t.due || ''} onChange={e => act.update(t, { due: e.target.value })} style={isOverdue(t, stages) ? { color: 'var(--red-ink)', fontWeight: 600 } : null} /></td>
          <td style={{ minWidth: 120 }}><div className="row"><div style={{ flex: 1 }}><Bar value={t.progress || 0} thin color={stages.find(s => s.name === t.status)?.color} /></div><input className="cellin num" style={{ width: 52, minWidth: 0 }} type="number" min="0" max="100" step="10" defaultValue={t.progress || 0} key={t.progress} onBlur={e => Number(e.target.value) !== Number(t.progress) && act.update(t, { progress: Number(e.target.value) })} /></div></td>
          <td><select className="cellin" value={t.blocked_by || ''} onChange={e => act.update(t, { blocked_by: e.target.value })}><option value="">—</option>{parties.map(p => <option key={p.id}>{p.name}</option>)}</select></td>
          <td className="small muted" style={{ maxWidth: 180, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.section}</td>
        </tr>)}</tbody></table>
    </div>
    {sel.size > 0 && <div className="bulkbar"><b>{sel.size} selected</b><div className="spacer" />
      <select className="select input" defaultValue="" onChange={e => { if (e.target.value) bulk({ patch: { status: e.target.value } }); e.target.value = ''; }}><option value="">Move to stage…</option>{stages.map(s => <option key={s.id}>{s.name}</option>)}</select>
      <select className="select input" defaultValue="" onChange={e => { if (e.target.value) bulk({ patch: { owner: e.target.value } }); e.target.value = ''; }}><option value="">Set owner…</option>{people.map(p => <option key={p.id}>{p.name}</option>)}</select>
      <select className="select input" defaultValue="" onChange={e => { const v = e.target.value; if (v) bulk({ patch: { blocked_by: v === '__none' ? '' : v } }); e.target.value = ''; }}><option value="">Waiting on…</option><option value="__none">Nobody</option>{parties.map(p => <option key={p.id}>{p.name}</option>)}</select>
      <input className="input" type="number" style={{ width: 70, height: 30 }} value={shift} onChange={e => setShift(Number(e.target.value))} /><button className="btn sm" onClick={() => bulk({ shiftDays: shift })}>Shift dates (days)</button>
      <button className="btn sm danger" onClick={() => { if (confirm(`Delete ${sel.size} items? This cannot be undone.`)) { bulk({ action: 'delete' }); setSel(new Set()); } }}><Trash2 size={14} />Delete</button>
      <button className="btn sm ghost" style={{ color: '#fff' }} onClick={() => setSel(new Set())}>Clear</button></div>}
  </>;
}
export async function downloadXlsx(act) {
  act.flash('Preparing Excel file…');
  const r = await fetch('/api/export/xlsx', { headers: { authorization: `Bearer ${JSON.parse(localStorage.getItem('hfms-session') || '{}').token || ''}` } });
  if (!r.ok) return act.flash('Export failed');
  const blob = await r.blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `HFMS-Task-Tracker-${todayISO()}.xlsx`; a.click();
}

/* ---------------- BLOCKERS ---------------- */
export function BlockersView({ tasks, stages, parties, act }) {
  const [editP, setEditP] = useState(null);
  const open = tasks.filter(t => !isDone(t, stages));
  const decisions = open.filter(t => (t.roadblocks || '').includes('Open decision'));
  return <>
    <div className="pagehead"><div><h1>Blockers</h1><p>What each party needs to unblock. Set "Waiting on" on any task to place it here.</p></div>
      <button className="btn primary" onClick={() => setEditP({ name: '', color: '#0570de', description: '' })}><Plus size={15} />Add party</button></div>
    <div className="parties">
      {parties.map(p => { const xs = open.filter(t => t.blocked_by === p.name).sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
        return <div key={p.id} className="card">
          <div className="phead"><span className="pchip" style={{ background: p.color, width: 12, height: 12 }} /><div><b>Waiting on {p.name}</b><div className="small muted">{p.description}</div></div><div className="spacer" /><span style={{ fontSize: 22, fontWeight: 600 }} className="num">{xs.length}</span><button className="btn ghost icon sm" onClick={() => setEditP(p)}><Pencil size={14} /></button></div>
          <div className="list">{xs.map(t => <div key={t.id} className="li" onClick={() => act.open(t)} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 4 }}>
            <div className="row"><span className="code">{t.code}</span><span className="t" style={{ flex: 1 }}>{t.requirement}</span><DueLabel t={t} stages={stages} /></div>
            {t.roadblocks && <div className="small muted" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{t.roadblocks}</div>}
            <div className="row"><StageBadge name={t.status} stages={stages} /><div className="spacer" />
              <button className="btn sm" onClick={e => { e.stopPropagation(); act.update(t, { blocked_by: '', ...(t.status === 'Blocked' ? { status: stages.find(s => !s.done && s.name !== 'Blocked')?.name || t.status } : {}) }); }}><Check size={13} />Unblocked</button></div>
          </div>)}{!xs.length && <Empty>Nothing waiting on {p.name}.</Empty>}</div>
        </div>; })}
    </div>
    <div className="card" style={{ marginTop: 16 }}><div className="hd"><Users size={15} /><h3>Open questions and decisions</h3><span className="small muted">{decisions.length} items carry an open question. Tag who must answer with "Waiting on".</span></div>
      <div className="list" style={{ maxHeight: 420, overflow: 'auto' }}>{decisions.map(t => <div key={t.id} className="li" onClick={() => act.open(t)}>
        <span className="code" style={{ width: 52 }}>{t.code}</span><span className="t">{t.roadblocks.replace(/^Open decision: /, '')}</span>
        <select className="input" style={{ width: 150, height: 28 }} value={t.blocked_by || ''} onClick={e => e.stopPropagation()} onChange={e => act.update(t, { blocked_by: e.target.value })}><option value="">Not assigned</option>{parties.map(p => <option key={p.id}>{p.name}</option>)}</select></div>)}</div></div>
    {editP && <PartyModal p={editP} act={act} onClose={() => setEditP(null)} />}
  </>;
}
export function PartyModal({ p, act, onClose }) {
  const [v, setV] = useState(p); const set = (k, x) => setV(o => ({ ...o, [k]: x }));
  return <Modal title={p.id ? `Edit ${p.name}` : 'New party'} onClose={onClose} footer={<>
    {p.id && <button className="btn danger" style={{ marginRight: 'auto' }} onClick={async () => { if (confirm(`Delete ${p.name}? Tasks waiting on them keep the label until changed.`) && await act.metaDel('parties', p.id)) onClose(); }}><Trash2 size={15} />Delete</button>}
    <button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={!v.name} onClick={async () => { if (await act.meta('parties', v)) onClose(); }}>Save</button></>}>
    <div style={{ display: 'grid', gap: 14 }}>
      <Field label="Name"><input className="input" value={v.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Penguin, Vendor, Legal" autoFocus /></Field>
      <Field label="Description"><input className="input" value={v.description || ''} onChange={e => set('description', e.target.value)} /></Field>
      <Field label="Colour"><input type="color" className="swatch" value={v.color} onChange={e => set('color', e.target.value)} /></Field>
    </div>
  </Modal>;
}

/* ---------------- ACTIVITY ---------------- */
export function ActivityView({ act, project }) {
  const [rows, setRows] = useState(null);
  useEffect(() => { act.api('/api/activity').then(setRows).catch(() => setRows([])); }, []); // eslint-disable-line
  const xs = (rows || []).filter(a => project === 'all' || !a.project || a.project === project);
  return <>
    <div className="pagehead"><div><h1>Activity</h1><p>Every change, who made it and when.</p></div></div>
    <div className="card"><div className="list">{!rows ? <Empty>Loading…</Empty> : !xs.length ? <Empty>No activity yet.</Empty> : xs.map(a => <div key={a.id} className="li" style={{ cursor: 'default' }}>
      <Avatar name={a.actor || 'System'} sm /><span className="code" style={{ width: 52 }}>{a.code}</span><span className="t">{a.text}</span>
      <span className="small faint" style={{ whiteSpace: 'nowrap' }}>{a.actor || 'System'} · {new Date(a.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span></div>)}</div></div>
  </>;
}
