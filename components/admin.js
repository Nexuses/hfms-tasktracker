'use client';
import { useState } from 'react';
import { Table2, FolderKanban, Columns3, Users, UserCircle, Bell, Database, Plus, Trash2, Save, Download, FileSpreadsheet, RotateCcw, Link2 } from 'lucide-react';
import { TrackerView, StageModal, downloadXlsx } from './views';
import { fmt } from './ui';

const TABS = [['tasks', 'Tasks', Table2], ['stages', 'Statuses', Columns3], ['people', 'Owners', UserCircle], ['reminders', 'Reminders', Bell], ['data', 'Data and export', Database]];

export function AdminView(ctx) {
  const [tab, setTab] = useState('tasks');
  return <>
    <div className="pagehead"><div><h1>Admin</h1><p>Update everything in one place: tasks, statuses, owners and reminders.</p></div>
      <div className="row"><button className="btn" onClick={() => downloadXlsx(ctx.act)}><FileSpreadsheet size={15} />Export to Excel</button><button className="btn primary" onClick={() => ctx.act.newTask({})}><Plus size={15} />New task</button></div></div>
    <div className="tabs">{TABS.map(([id, l, I]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}><I size={15} />{l}</button>)}</div>
    {tab === 'tasks' && <TrackerView {...ctx} embedded />}
    {tab === 'stages' && <StagesTab ctx={ctx} />}
    {tab === 'people' && <EditTable ctx={ctx} kind="people" rows={ctx.people} cols={[['name', 'Name', 200], ['role', 'Role', 200], ['email', 'Email', 280]]} blank={{ name: '', role: '', email: '' }} />}
    {tab === 'reminders' && <EditTable ctx={ctx} kind="reminders" rows={ctx.reminders}
      cols={[['title', 'Reminder', 360], ['due', 'Date', 150, 'date'], ['note', 'Note', 320], ['done', 'Done', 60, 'check']]}
      blank={{ title: '', due: new Date().toISOString().slice(0, 10), project: 'plan', note: '', done: 0 }} />}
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
  return <div className="card"><div className="hd"><h3>Statuses</h3><span className="small muted">Order sets the Kanban column order. A status marked complete counts towards % done.</span><div className="spacer" /><button className="btn primary sm" onClick={() => setEdit({ name: '', color: '#8792a2', sort: (ctx.stages.at(-1)?.sort || 0) + 1, done: 0 })}><Plus size={14} />Add stage</button></div>
    <div className="list">{ctx.stages.map(s => <div key={s.id} className="li" onClick={() => setEdit(s)}><span className="pchip" style={{ background: s.color, width: 14, height: 14 }} /><b className="t">{s.name}</b>{!!s.done && <span className="tag">Complete</span>}<span className="small muted">{ctx.allTasks.filter(t => t.status === s.name).length} tasks · order {s.sort}</span></div>)}</div>
    {edit && <StageModal s={edit} act={ctx.act} onClose={() => setEdit(null)} />}</div>;
}
function DataTab({ ctx }) {
  return <div className="grid2">
    <div className="card"><div className="hd"><FileSpreadsheet size={15} /><h3>Excel export</h3></div><div className="bd">
      <p className="muted" style={{ marginTop: 0 }}>The task list in the same columns as the Dev Timeline sheet: Phase, Task, Owner, Start, End, Start date, End date, Status.</p>
      <div className="row"><button className="btn primary" onClick={() => downloadXlsx(ctx.act)}><Download size={15} />Download .xlsx</button>
        <button className="btn" onClick={() => { const k = JSON.parse(localStorage.getItem('hfms-session') || '{}').token || ''; location.href = `/api/export?t=${encodeURIComponent(k)}`; }}><Download size={15} />CSV</button></div></div></div>
    <div className="card"><div className="hd"><Database size={15} /><h3>Database</h3></div><div className="bd">
      <p className="muted" style={{ marginTop: 0 }}>Storage: <b>MongoDB Atlas (permanent)</b>. {ctx.allTasks.length} tasks, {ctx.reminders.length} reminders.</p>
      <button className="btn danger" onClick={async () => { if (confirm('Reset everything (tasks, statuses, owners, reminders and activity) to the Dev Timeline sheet? Sign-in accounts are kept. This cannot be undone.')) { await ctx.act.api('/api/admin', 'POST', { action: 'reseed' }); await ctx.act.load(); ctx.act.flash('Reset to sheet import'); } }}><RotateCcw size={15} />Reset to the sheet</button></div></div>
  </div>;
}
