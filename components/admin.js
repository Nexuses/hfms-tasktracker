'use client';
import { useState } from 'react';
import { Table2, FolderKanban, Columns3, Users, UserCircle, Bell, Database, Plus, Trash2, Save, Download, FileSpreadsheet, RotateCcw, Link2 } from 'lucide-react';
import { TrackerView, StageModal, PartyModal, downloadXlsx } from './views';
import { fmt } from './ui';

const TABS = [['tasks', 'Tasks', Table2], ['projects', 'Projects', FolderKanban], ['stages', 'Kanban stages', Columns3], ['parties', 'Parties', Users], ['people', 'People', UserCircle], ['reminders', 'Reminders', Bell], ['data', 'Data and export', Database]];

export function AdminView(ctx) {
  const [tab, setTab] = useState('tasks');
  return <>
    <div className="pagehead"><div><h1>Admin</h1><p>Update everything in one place: tasks, projects, Kanban stages, blocking parties, people and reminders.</p></div>
      <div className="row"><button className="btn" onClick={() => downloadXlsx(ctx.act)}><FileSpreadsheet size={15} />Export to Excel</button><button className="btn primary" onClick={() => ctx.act.newTask({})}><Plus size={15} />New task</button></div></div>
    <div className="tabs">{TABS.map(([id, l, I]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}><I size={15} />{l}</button>)}</div>
    {tab === 'tasks' && <TrackerView {...ctx} embedded />}
    {tab === 'projects' && <EditTable ctx={ctx} kind="projects" rows={ctx.projects} keyText
      cols={[['id', 'ID (short code)', 120], ['name', 'Name', 220], ['description', 'Description', 380], ['color', 'Colour', 70, 'color'], ['sort', 'Order', 70, 'number']]}
      blank={{ id: '', name: '', description: '', color: '#635bff', sort: ctx.projects.length + 1 }} />}
    {tab === 'stages' && <StagesTab ctx={ctx} />}
    {tab === 'parties' && <PartiesTab ctx={ctx} />}
    {tab === 'people' && <EditTable ctx={ctx} kind="people" rows={ctx.people} cols={[['name', 'Name', 200], ['role', 'Role', 200], ['email', 'Email', 280]]} blank={{ name: '', role: '', email: '' }} />}
    {tab === 'reminders' && <EditTable ctx={ctx} kind="reminders" rows={ctx.reminders}
      cols={[['title', 'Reminder', 360], ['due', 'Date', 150, 'date'], ['project', 'Project', 160, 'project'], ['note', 'Note', 280], ['done', 'Done', 60, 'check']]}
      blank={{ title: '', due: new Date().toISOString().slice(0, 10), project: '', note: '', done: 0 }} />}
    {tab === 'data' && <DataTab ctx={ctx} />}
  </>;
}

function EditTable({ ctx, kind, rows, cols, blank, keyText }) {
  const [edits, setEdits] = useState({}); const [nw, setNw] = useState(null);
  const val = (r, c) => edits[r.id]?.[c] ?? r[c] ?? '';
  const set = (id, c, v) => setEdits(e => ({ ...e, [id]: { ...e[id], [c]: v } }));
  const save = async r => { if (await ctx.act.meta(kind, { ...r, ...edits[r.id] })) { setEdits(e => { const n = { ...e }; delete n[r.id]; return n; }); ctx.act.flash('Saved'); } };
  const input = (c, type, v, on) => type === 'color' ? <input type="color" className="swatch" value={v || '#635bff'} onChange={e => on(e.target.value)} />
    : type === 'check' ? <input type="checkbox" checked={!!Number(v)} onChange={e => on(e.target.checked ? 1 : 0)} />
    : type === 'project' ? <select className="cellin" value={v} onChange={e => on(e.target.value)}><option value="">All</option>{ctx.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
    : <input className="cellin" type={type || 'text'} value={v} onChange={e => on(type === 'number' ? Number(e.target.value) : e.target.value)} />;
  return <div className="card">
    <div className="tablewrap" style={{ border: 0 }}><table className="tbl"><thead><tr>{cols.map(([c, l, w]) => <th key={c} style={{ width: w }}>{l}</th>)}<th style={{ width: 150 }} /></tr></thead>
      <tbody>{rows.map(r => <tr key={r.id}>{cols.map(([c, , , type]) => <td key={c}>{keyText && c === 'id' ? <span className="code">{r.id}</span> : input(c, type, val(r, c), v => set(r.id, c, v))}</td>)}
        <td><div className="row">{edits[r.id] && <button className="btn sm primary" onClick={() => save(r)}><Save size={13} />Save</button>}
          <button className="btn sm ghost icon" title="Delete" onClick={() => confirm('Delete this row?') && ctx.act.metaDel(kind, r.id)}><Trash2 size={14} /></button></div></td></tr>)}
        {nw && <tr className="sel">{cols.map(([c, , , type]) => <td key={c}>{input(c, type, nw[c], v => setNw(o => ({ ...o, [c]: v })))}</td>)}
          <td><div className="row"><button className="btn sm primary" onClick={async () => { if (await ctx.act.meta(kind, nw)) { setNw(null); ctx.act.flash('Added'); } }}><Save size={13} />Add</button><button className="btn sm ghost" onClick={() => setNw(null)}>Cancel</button></div></td></tr>}
      </tbody></table></div>
    {!nw && <div className="bd"><button className="btn" onClick={() => setNw({ ...blank })}><Plus size={15} />Add row</button></div>}
  </div>;
}

function StagesTab({ ctx }) {
  const [edit, setEdit] = useState(null);
  return <div className="card"><div className="hd"><h3>Kanban stages</h3><span className="small muted">Order sets the column order. A stage marked complete counts towards % done.</span><div className="spacer" /><button className="btn primary sm" onClick={() => setEdit({ name: '', color: '#8792a2', sort: (ctx.stages.at(-1)?.sort || 0) + 1, done: 0 })}><Plus size={14} />Add stage</button></div>
    <div className="list">{ctx.stages.map(s => <div key={s.id} className="li" onClick={() => setEdit(s)}><span className="pchip" style={{ background: s.color, width: 14, height: 14 }} /><b className="t">{s.name}</b>{!!s.done && <span className="tag">Complete</span>}<span className="small muted">{ctx.allTasks.filter(t => t.status === s.name).length} tasks · order {s.sort}</span></div>)}</div>
    {edit && <StageModal s={edit} act={ctx.act} onClose={() => setEdit(null)} />}</div>;
}
function PartiesTab({ ctx }) {
  const [edit, setEdit] = useState(null);
  return <div className="card"><div className="hd"><h3>Parties that can block work</h3><div className="spacer" /><button className="btn primary sm" onClick={() => setEdit({ name: '', color: '#0570de', description: '' })}><Plus size={14} />Add party</button></div>
    <div className="list">{ctx.parties.map(p => <div key={p.id} className="li" onClick={() => setEdit(p)}><span className="pchip" style={{ background: p.color, width: 14, height: 14 }} /><b className="t">{p.name} <span className="small muted" style={{ fontWeight: 400 }}>{p.description}</span></b><span className="small muted">{ctx.allTasks.filter(t => t.blocked_by === p.name).length} waiting</span></div>)}</div>
    {edit && <PartyModal p={edit} act={ctx.act} onClose={() => setEdit(null)} />}</div>;
}
function DataTab({ ctx }) {
  return <div className="grid2">
    <div className="card"><div className="hd"><FileSpreadsheet size={15} /><h3>Excel export</h3></div><div className="bd">
      <p className="muted" style={{ marginTop: 0 }}>A formatted workbook: Summary with progress by project and stage, the full task list, a Gantt chart coloured by stage with today and reminders marked, Due and upcoming, Blockers by party, and Reminders.</p>
      <div className="row"><button className="btn primary" onClick={() => downloadXlsx(ctx.act)}><Download size={15} />Download .xlsx</button>
        <button className="btn" onClick={() => { const k = JSON.parse(localStorage.getItem('cx-session') || '{}').pass || ''; location.href = `/api/export?k=${encodeURIComponent(k)}`; }}><Download size={15} />CSV</button></div></div></div>
    <div className="card"><div className="hd"><Database size={15} /><h3>Database</h3></div><div className="bd">
      <p className="muted" style={{ marginTop: 0 }}>Storage: <b>{ctx.storage === 'neon' ? 'Neon Postgres (permanent)' : 'Temporary SQLite'}</b>. {ctx.allTasks.length} tasks, {ctx.reminders.length} reminders.</p>
      <button className="btn danger" onClick={async () => { if (confirm('Reset all tasks and activity to the original Checklist import? Projects, stages, parties, people and reminders are kept. This cannot be undone.')) { await ctx.act.api('/api/admin', 'POST', { action: 'reseed' }); await ctx.act.load(); ctx.act.flash('Reset to Checklist import'); } }}><RotateCcw size={15} />Reset tasks to Checklist import</button></div></div>
    <div className="card"><div className="hd"><Link2 size={15} /><h3>Linear</h3></div><div className="bd">
      <p className="muted" style={{ marginTop: 0 }}>Tasks can be mirrored into a Linear project, one issue per task with ID, stage, owner, due date and blocker. Ask Claude to sync, or add a Linear API key to this app later for automatic two-way sync.</p></div></div>
  </div>;
}
