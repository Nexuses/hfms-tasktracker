'use client';
import { X } from 'lucide-react';

export const DAY = 86400000;
export const todayISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
export const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const diffDays = (a, b) => Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / DAY);
export const fmt = (d, o = { day: 'numeric', month: 'short' }) => d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB', o) : '';
export const initials = n => (n || '?').split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase();

export function stageMap(stages) { return Object.fromEntries(stages.map(s => [s.name, s])); }
export function isDone(t, stages) { const s = stages.find(x => x.name === t.status); return s ? !!s.done : t.status === 'Done'; }
export function isOverdue(t, stages) { return t.due && t.due < todayISO() && !isDone(t, stages); }

const tint = hex => {
  const h = (hex || '#a3acba').replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return { bg: `rgba(${r},${g},${b},.14)`, ink: `rgb(${Math.round(r * .62)},${Math.round(g * .62)},${Math.round(b * .62)})` };
};
export function StageBadge({ name, stages }) {
  const s = stages.find(x => x.name === name); const c = tint(s?.color);
  return <span className="badge" style={{ background: c.bg, color: c.ink }}><span className="dot" style={{ background: s?.color || '#a3acba' }} />{name || '—'}</span>;
}
export function PartyBadge({ name, parties }) {
  if (!name) return null; const p = parties.find(x => x.name === name); const c = tint(p?.color || '#df1b41');
  return <span className="badge" style={{ background: c.bg, color: c.ink }}>Waiting on {name}</span>;
}
export function Avatar({ name, sm }) {
  let h = 0; for (const ch of name || '') h = (h * 31 + ch.charCodeAt(0)) % 360;
  return <span className={`avatar ${sm ? 'sm' : ''}`} title={name} style={{ background: `hsl(${h} 55% 52%)` }}>{initials(name)}</span>;
}
export function DueLabel({ t, stages }) {
  if (!t.due) return null;
  const done = isDone(t, stages); const d = diffDays(todayISO(), t.due);
  const cls = !done && d < 0 ? 'over' : !done && d <= 3 ? 'soon' : '';
  const txt = done ? fmt(t.due) : d < 0 ? `${-d}d overdue` : d === 0 ? 'Due today' : d === 1 ? 'Tomorrow' : fmt(t.due);
  return <span className={`due ${cls}`}>{txt}</span>;
}
/** Stacked progress bar by stage */
export function StageBar({ tasks, stages, lg }) {
  const n = tasks.length || 1;
  return <div className={`prog ${lg ? 'lg' : ''}`} title={stages.map(s => `${s.name}: ${tasks.filter(t => t.status === s.name).length}`).join(' · ')}>
    {[...stages].sort((a, b) => (b.done - a.done) || (a.sort - b.sort)).map(s => { const k = tasks.filter(t => t.status === s.name).length; return k ? <i key={s.id} style={{ width: `${k / n * 100}%`, background: s.color }} /> : null; })}
  </div>;
}
export function Bar({ value, color = 'var(--indigo)', thin }) {
  return <div className={`prog ${thin ? 'thin' : ''}`}><i style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} /></div>;
}
export function Modal({ title, onClose, children, footer, wide }) {
  return <div className="overlay" onMouseDown={onClose}>
    <div className="modal" style={wide ? { width: 'min(760px,94vw)' } : null} onMouseDown={e => e.stopPropagation()}>
      <div className="mh"><h2>{title}</h2><div className="spacer" /><button className="btn ghost icon" onClick={onClose}><X size={16} /></button></div>
      <div className="mb">{children}</div>
      {footer && <div className="mf">{footer}</div>}
    </div>
  </div>;
}
export const Field = ({ label, children, style }) => <label className="field" style={style}><span>{label}</span>{children}</label>;
export function Empty({ children }) { return <div className="empty">{children}</div>; }
