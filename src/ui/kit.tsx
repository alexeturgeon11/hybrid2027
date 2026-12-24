import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getRevision, getState, subscribe } from '../db';
import type { DataState } from '../db';
import { todayISO } from '../logic/dates';

/* ------------------------------ Données réactives ------------------------------ */

export function useData(): DataState {
  useSyncExternalStore(subscribe, getRevision);
  return getState();
}

/** Date locale du jour, mise à jour si l'application reste ouverte après minuit ou revient au premier plan (V1.2.6). */
export function useToday(): string {
  const [day, setDay] = useState(todayISO);
  useEffect(() => {
    const check = () => setDay(todayISO());
    const timer = setInterval(check, 30000);
    document.addEventListener('visibilitychange', check); addEventListener('pageshow', check); addEventListener('focus', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); removeEventListener('pageshow', check); removeEventListener('focus', check); };
  }, []);
  return day;
}

/* ------------------------------ Icônes (traits fins) ------------------------------ */

const P: Record<string, string> = {
  today: 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z',
  program: 'M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 12h3M8 16h6',
  progress: 'M4 19h16M6 16l4-5 3 3 5-7',
  recovery: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  coach: 'M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 9.5h8M8 12.5h5',
  back: 'M15 5l-7 7 7 7',
  close: 'M6 6l12 12M18 6 6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  chev: 'M9 6l6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  play: 'M8 5.5v13l11-6.5z',
  pause: 'M8 5v14M16 5v14',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  upload: 'M12 16V4M7 9l5-5 5 5M5 20h14',
  download: 'M12 4v12M7 11l5 5 5-5M5 20h14',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  share: 'M12 3v12M8 7l4-4 4 4M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7',
  timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M9 2h6',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
  warn: 'M12 4 2.5 20h19zM12 10v4M12 17h.01',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  trash: 'M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13',
  swap: 'M7 7h11l-3-3M17 17H6l3 3',
  calendar: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2',
  dumbbell: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12',
  // Wellness v1.1.1
  flame: 'M12 21c-3.5 0-6-2.4-6-5.6 0-3.3 2.6-5 3.4-8.4.2-.8 1.2-1 1.6-.3C13 9 18 11 18 15.4 18 18.6 15.5 21 12 21zM12 21c-1.5 0-2.6-1.1-2.6-2.5 0-1.6 1.4-2.5 2.6-4 1.2 1.5 2.6 2.4 2.6 4 0 1.4-1.1 2.5-2.6 2.5z',
  bath: 'M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5zM6 12V6a2 2 0 0 1 4 0M7 19l-1 2M17 19l1 2',
  snow: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5',
  contrast: 'M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18',
  legs: 'M8 3v9l-2 8h4l1-6M16 3v9l2 8h-4l-1-6M8 7h3M13 7h3',
  bolt: 'M13 3 5 13h6l-1 8 8-10h-6z',
  roller: 'M4 9h16v6H4zM4 12H2M22 12h-2M8 9v6M12 9v6M16 9v6',
  hands: 'M7 11V6a1.5 1.5 0 0 1 3 0v4M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9a1.5 1.5 0 0 1 3 0v4a8 8 0 0 1-8 8 6 6 0 0 1-5-3l-2.5-4a1.5 1.5 0 0 1 2.6-1.5L7 14',
  gun: 'M3 8h11a3 3 0 0 1 0 6h-1l-1 7H9l1-7H3zM17 11h4',
  walk: 'M13 4.5a1.5 1.5 0 1 0 0-.01M11 8l-3 3 1 4M11 8l3 3 3 1M11 8l1 6-3 7M12 14l3 7',
  bike: 'M6 18a3.5 3.5 0 1 0 0-.01M18 18a3.5 3.5 0 1 0 0-.01M6 18l4-8h5l3 8M9 10 8 7H6M14 6h2l-1 4',
  mobility: 'M12 4.5a1.5 1.5 0 1 0 0-.01M5 9h14M12 9v5l-4 6M12 14l4 6',
  stretch: 'M7 4.5a1.5 1.5 0 1 0 0-.01M7 8l3 5h9M10 13l-3 7M4 11l3-3',
  meditate: 'M12 4.5a1.5 1.5 0 1 0 0-.01M12 8v6M5 18c2-3 4-4 7-4s5 1 7 4M8 11l4 1 4-1M4 20h16',
  breath: 'M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7',
  relax: 'M12 3c-4 3-6 6-6 9a6 6 0 0 0 12 0c0-3-2-6-6-9zM12 9v12',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  couch: 'M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M3 11h18v6H3zM5 17v2M19 17v2',
  cross: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  drop: 'M12 3c3.5 4.5 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 2.5-6.5 6-11z',
  list: 'M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01',
  up: 'M6 15l6-6 6 6',
  archive: 'M3 5h18v4H3zM5 9v10h14V9M10 13h4',
  down: 'M6 9l6 6 6-6',
  // Nutrition v1.2.0
  meal: 'M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3M17 21V3c-2 1.2-3 3.5-3 6.5 0 2 1 3 3 3',
  apple: 'M12 7.5c-1.6-1.1-5.2-1.4-6.6 1.6-1.3 2.8-.3 7.4 2.4 10.2 1.3 1.3 2.7 1.3 4.2.5 1.5.8 2.9.8 4.2-.5 2.7-2.8 3.7-7.4 2.4-10.2-1.4-3-5-2.7-6.6-1.6zM12 7.5c0-2 .8-3.5 2.5-4.5',
  // Nutrition v1.2.2
  camera: 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01',
  book: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6',
  bowl: 'M3 11h18a9 9 0 0 1-18 0zM8 7.5c0-1.4 1-1.8 1-3.2M12 7.5c0-1.4 1-1.8 1-3.2M16 7.5c0-1.4 1-1.8 1-3.2',
};

/** Sans `size` ni règle CSS du conteneur, une icône mesure 20 px : les attributs width/height cèdent à toute règle CSS (BUG-UI-001). */
export function Icon({ name, size }: { name: keyof typeof P | string; size?: number }) {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={size ? { width: size, height: size } : undefined} aria-hidden="true">
      <path d={P[name] || P.info} />
    </svg>
  );
}

/* ------------------------------ Composants de base ------------------------------ */

export function Scale({ value, onChange, min = 1, max = 5, ends, danger }: { value?: number; onChange: (v: number | undefined) => void; min?: number; max?: number; ends?: [string, string]; danger?: boolean }) {
  const vals: number[] = [];
  for (let i = min; i <= max; i++) vals.push(i);
  return (
    <div>
      <div className={`scale${danger ? ' danger' : ''}`} style={{ gridTemplateColumns: `repeat(${vals.length}, 1fr)` }}>
        {vals.map((v) => (
          <button key={v} type="button" className={value === v ? 'on' : ''} onClick={() => onChange(value === v ? undefined : v)} aria-pressed={value === v}>{v}</button>
        ))}
      </div>
      {ends && <div className="scale-ends"><span>{ends[0]}</span><span>{ends[1]}</span></div>}
    </div>
  );
}

export function ScaleField({ label, value, onChange, min, max, ends, danger, optional = true }: { label: string; value?: number; onChange: (v: number | undefined) => void; min?: number; max?: number; ends?: [string, string]; danger?: boolean; optional?: boolean }) {
  return (
    <div className="field">
      <div className="scale-label"><span className="lbl">{label}</span><span className="muted small">{value !== undefined ? `${value}${max ? `/${max}` : ''}` : optional ? 'facultatif' : ''}</span></div>
      <Scale value={value} onChange={onChange} min={min} max={max} ends={ends} danger={danger} />
    </div>
  );
}

export function NumField({ label, value, onChange, unit, step = 'any', placeholder }: { label: string; value?: number; onChange: (v: number | undefined) => void; unit?: string; step?: string; placeholder?: string }) {
  return (
    <div className="field">
      <label>{label}{unit ? <span className="muted"> ({unit})</span> : null}</label>
      <input type="number" inputMode="decimal" step={step} placeholder={placeholder} value={value ?? ''} onChange={(e: any) => { const v = e.target.value; onChange(v === '' ? undefined : Number(v)); }} />
    </div>
  );
}

export function TextField({ label, value, onChange, placeholder, multiline, type = 'text' }: { label: string; value?: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean; type?: string }) {
  return (
    <div className="field">
      <label>{label}</label>
      {multiline
        ? <textarea value={value ?? ''} placeholder={placeholder} onChange={(e: any) => onChange(e.target.value)} />
        : <input type={type} value={value ?? ''} placeholder={placeholder} onChange={(e: any) => onChange(e.target.value)} />}
    </div>
  );
}

export function ToggleChips({ options, value, onChange, multi = true }: { options: string[]; value: string[]; onChange: (v: string[]) => void; multi?: boolean }) {
  return (
    <div className="toggle-chips">
      {options.map((o) => {
        const on = value.includes(o);
        return <button key={o} type="button" className={`toggle-chip${on ? ' on' : ''}`} onClick={() => onChange(on ? value.filter((x) => x !== o) : multi ? [...value, o] : [o])}>{o}</button>;
      })}
    </div>
  );
}

export function Seg<T extends string>({ options, value, onChange }: { options: { v: T; l: string }[]; value: T; onChange: (v: T) => void }) {
  return <div className="seg">{options.map((o) => <button key={o.v} className={value === o.v ? 'on' : ''} onClick={() => onChange(o.v)}>{o.l}</button>)}</div>;
}

export function Banner({ kind = 'info', children }: { kind?: 'info' | 'warn' | 'err' | 'ok'; children: any }) {
  return <div className={`banner ${kind}`}><Icon name={kind === 'err' || kind === 'warn' ? 'warn' : kind === 'ok' ? 'check' : 'info'} /><div>{children}</div></div>;
}

export function Sheet({ title, onClose, children, footer }: { title?: string; onClose: () => void; children: any; footer?: any }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);
  return (
    <div className="sheet-backdrop" onClick={(e: any) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="grabber" />
        {title && <div className="sheet-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Fermer"><Icon name="close" /></button></div>}
        {children}
        {footer && <div className="mt16">{footer}</div>}
      </div>
    </div>
  );
}

export function TopBar({ title, onBack, right }: { title: string; onBack?: () => void; right?: any }) {
  return (
    <div className="topbar-sticky">
      {onBack ? <button className="icon-btn" onClick={onBack} aria-label="Retour"><Icon name="back" /></button> : <span style={{ width: 42 }} />}
      <div className="title">{title}</div>
      {right || <span style={{ width: 42 }} />}
    </div>
  );
}

export function Stat({ v, unit, l }: { v: any; unit?: string; l: string }) {
  return <div className="stat"><div className="v">{v ?? '—'}{v !== null && v !== undefined && unit ? <small>{unit}</small> : null}</div><div className="l">{l}</div></div>;
}

/* ------------------------------ Graphiques simples (SVG) ------------------------------ */

export interface Pt { x: string; y: number | null }

export function LineChart({ data, height = 120, color = 'var(--sage)', unit = '', yMin, yMax, invert }: { data: Pt[]; height?: number; color?: string; unit?: string; yMin?: number; yMax?: number; invert?: boolean }) {
  const pts = data.filter((d) => d.y !== null) as { x: string; y: number }[];
  if (pts.length < 1) return <div className="empty small">Pas encore de données</div>;
  const W = 320, H = height, pl = 30, pr = 8, pt = 10, pb = 20;
  const ys = pts.map((p) => p.y);
  let lo = yMin ?? Math.min(...ys), hi = yMax ?? Math.max(...ys);
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.1; if (yMin === undefined) lo -= pad; if (yMax === undefined) hi += pad;
  const n = data.length;
  const X = (i: number) => pl + (n === 1 ? (W - pl - pr) / 2 : (i * (W - pl - pr)) / (n - 1));
  const Y = (v: number) => { const t = (v - lo) / (hi - lo); return pt + (invert ? t : 1 - t) * (H - pt - pb); };
  const segs: string[] = []; let cur = '';
  data.forEach((d, i) => { if (d.y === null) { if (cur) segs.push(cur); cur = ''; } else cur += `${cur ? 'L' : 'M'}${X(i).toFixed(1)},${Y(d.y).toFixed(1)}`; });
  if (cur) segs.push(cur);
  const labelEvery = Math.max(1, Math.ceil(n / 6));
  const fmt = (v: number) => (Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img">
      {[lo + (hi - lo) * 0.1, (lo + hi) / 2, hi - (hi - lo) * 0.1].map((g, i) => (
        <g key={i}><line x1={pl} x2={W - pr} y1={Y(g)} y2={Y(g)} stroke="var(--line)" strokeDasharray="3 4" /><text x={pl - 4} y={Y(g) + 3} textAnchor="end">{fmt(g)}{unit}</text></g>
      ))}
      {segs.map((d, i) => <path key={i} d={d} fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />)}
      {data.map((d, i) => d.y !== null ? <circle key={i} cx={X(i)} cy={Y(d.y)} r={n > 30 ? 1.8 : 3.2} fill="#fff" stroke={color} strokeWidth={1.8} /> : null)}
      {data.map((d, i) => (i % labelEvery === 0 || i === n - 1) ? <text key={'l' + i} x={X(i)} y={H - 5} textAnchor="middle">{d.x}</text> : null)}
    </svg>
  );
}

export function BarChart({ data, height = 120, color = 'var(--sage)', unit = '' }: { data: Pt[]; height?: number; color?: string; unit?: string }) {
  if (!data.some((d) => d.y !== null)) return <div className="empty small">Pas encore de données</div>;
  const W = 320, H = height, pl = 6, pr = 6, pt = 14, pb = 20;
  const hi = Math.max(...data.map((d) => d.y || 0), 0.0001);
  const bw = (W - pl - pr) / data.length;
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img">
      {data.map((d, i) => {
        const h = d.y ? ((d.y / hi) * (H - pt - pb)) : 0;
        const x = pl + i * bw + bw * 0.18;
        return (
          <g key={i}>
            {d.y === null
              ? <rect x={x} y={H - pb - 3} width={bw * 0.64} height={3} rx={1.5} fill="var(--line)" />
              : <rect x={x} y={H - pb - h} width={bw * 0.64} height={Math.max(h, 2)} rx={5} fill={color} />}
            {d.y !== null && <text x={x + bw * 0.32} y={H - pb - h - 4} textAnchor="middle">{Math.round(d.y * 10) / 10}{unit}</text>}
            <text x={x + bw * 0.32} y={H - 5} textAnchor="middle">{d.x}</text>
          </g>
        );
      })}
    </svg>
  );
}

/* ------------------------------ Toast & confirmation ------------------------------ */

interface ToastMsg { text: string; actions?: { label: string; run: () => void }[] }
let toastSet: ((m: ToastMsg | null) => void) | null = null;
let toastTimer: any;
export function toast(msg: string) {
  toastSet?.({ text: msg });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastSet?.(null), 2600);
}
/** Message avec actions (ex. « Annuler », « Détails »), visible plus longtemps. */
export function toastAction(text: string, actions: { label: string; run: () => void }[], ms = 5000) {
  toastSet?.({ text, actions });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastSet?.(null), ms);
}
export function ToastHost() {
  const [m, setM] = useState<ToastMsg | null>(null);
  useEffect(() => { toastSet = setM; return () => { toastSet = null; }; }, []);
  if (!m) return null;
  return (
    <div className="toast" role="status" style={m.actions ? { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 8px 8px 16px' } : undefined}>
      <span style={{ flex: 1 }}>{m.text}</span>
      {m.actions?.map((a) => <button key={a.label} className="toast-act" onClick={() => { clearTimeout(toastTimer); setM(null); a.run(); }}>{a.label}</button>)}
    </div>
  );
}

interface ConfirmReq { title: string; body?: string; ok?: string; danger?: boolean; resolve: (b: boolean) => void }
let confirmSet: ((r: ConfirmReq | null) => void) | null = null;
export function confirmDialog(title: string, body?: string, opts: { ok?: string; danger?: boolean } = {}): Promise<boolean> {
  return new Promise((resolve) => {
    if (!confirmSet) { resolve(window.confirm(`${title}\n\n${body || ''}`)); return; }
    confirmSet({ title, body, ...opts, resolve });
  });
}
export function ConfirmHost() {
  const [r, setR] = useState<ConfirmReq | null>(null);
  useEffect(() => { confirmSet = setR; return () => { confirmSet = null; }; }, []);
  if (!r) return null;
  const done = (b: boolean) => { r.resolve(b); setR(null); };
  return (
    <Sheet onClose={() => done(false)}>
      <h2>{r.title}</h2>
      {r.body && <p className="muted mt8 pre">{r.body}</p>}
      <div className="btn-row mt24">
        <button className="btn" onClick={() => done(false)}>Annuler</button>
        <button className={`btn ${r.danger ? 'danger' : 'primary'}`} onClick={() => done(true)}>{r.ok || 'Confirmer'}</button>
      </div>
    </Sheet>
  );
}

export function readFileText(file: File): Promise<string> {
  return new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result || '')); fr.onerror = () => rej(fr.error); fr.readAsText(file); });
}

/**
 * Choix d'un fichier texte : point de passage de tous les imports (BUG-IMPORT-001).
 *  • onStart : un nouveau fichier est choisi → l'écran efface l'aperçu précédent, pour ne jamais confirmer un autre fichier que celui choisi ;
 *  • lecture impossible (fichier déplacé, modifié, non téléchargé…) → message, et le même fichier peut être choisi de nouveau ;
 *  • deux choix rapprochés → seul le dernier compte. Une annulation ne change rien.
 */
export function FilePick({ accept, onText, onStart, label = 'Choisir un fichier', icon = 'upload' }: { accept: string; onText: (t: string, name: string) => void; onStart: () => void; label?: string; icon?: string }) {
  const last = useRef(0);
  const [err, setErr] = useState<string | null>(null);
  const pick = async (input: HTMLInputElement) => {
    const f = input.files?.[0]; if (!f) return;
    const n = ++last.current;
    setErr(null); onStart();
    let text: string;
    try { text = await readFileText(f); } catch {
      if (n !== last.current) return;
      input.value = '';
      setErr(`Impossible de lire « ${f.name} ». Le fichier a peut-être été déplacé ou modifié, ou n’est pas encore téléchargé sur l’appareil. Rien n’a été importé : choisissez-le de nouveau.`);
      return;
    }
    if (n !== last.current) return;
    input.value = '';
    onText(text, f.name);
  };
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <label className="btn block" style={{ cursor: 'pointer' }}>
        <Icon name={icon} /> {label}
        <input type="file" accept={accept} style={{ display: 'none' }} onChange={(e: any) => { void pick(e.target); }} />
      </label>
      {err && <div className="mt8" role="alert" data-file-error><Banner kind="err">{err}</Banner></div>}
    </div>
  );
}
