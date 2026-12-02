"use client";
import { useEffect, useRef, useState } from 'react';
/* Small shared data-visualisation pieces (pure SVG/CSS, no dependencies). */

const LEVEL_COLORS = ['#cfd6df', '#1ce400', '#1ce400', '#ffc800', '#ffc800', '#ffc800', '#ffc800', '#ff6309', '#ff6309', '#fe1f00'];

/** FACEIT skill level as a ring gauge: the arc fills with the level, coloured by tier. */
export function LevelRing({ level, size = 26 }: { level: number | null | undefined; size?: number }) {
  if (level == null || !Number.isFinite(level)) return null;
  const value = Math.max(1, Math.min(10, Math.round(level)));
  const color = LEVEL_COLORS[value - 1];
  const r = 11, c = 2 * Math.PI * r, arc = c * 0.8, filled = arc * (value / 10);
  return <svg className="level-ring" width={size} height={size} viewBox="0 0 28 28" role="img" aria-label={`Level ${value}`}>
    <circle cx="14" cy="14" r={r} fill="#12171d" stroke="rgba(255,255,255,.12)" strokeWidth="2.6" strokeDasharray={`${arc} ${c}`} strokeLinecap="round" transform="rotate(126 14 14)" />
    <circle cx="14" cy="14" r={r} fill="none" stroke={color} strokeWidth="2.6" strokeDasharray={`${filled} ${c}`} strokeLinecap="round" transform="rotate(126 14 14)" />
    <text x="14" y="18.2" textAnchor="middle" fill={color} fontSize="11.5" fontWeight="700" fontFamily="Barlow Condensed, Arial Narrow, sans-serif">{value}</text>
  </svg>;
}

/** Inline horizontal bar: value relative to max, optional colour. */
export function Meter({ value, max, color, className = '' }: { value: number | null | undefined; max: number; color?: string; className?: string }) {
  const share = value != null && Number.isFinite(value) && max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return <span className={`meter ${className}`} aria-hidden="true"><i style={{ width: `${share * 100}%`, ...(color ? { background: color } : {}) }} /></span>;
}

export type RadarAxis = { label: string; a: number | null; b: number | null; max: number };
/** Two-player radar chart. Values are scaled per axis against `max`. */
export function Radar({ axes, size = 260 }: { axes: RadarAxis[]; size?: number }) {
  const usable = axes.filter(axis => axis.a != null || axis.b != null);
  if (usable.length < 3) return null;
  const cx = 130, cy = 130, R = 82, n = usable.length;
  const point = (i: number, share: number) => {
    const angle = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return [cx + Math.cos(angle) * R * share, cy + Math.sin(angle) * R * share];
  };
  // Scale against the better player on each axis and stretch the top 50% of the range,
  // so real differences are visible instead of two near-identical shapes.
  const share = (value: number | null, max: number) => value == null || max <= 0 ? 0.1 : Math.max(0.1, Math.min(1, 0.1 + 0.9 * (value / max - 0.5) / 0.5));
  const shape = (key: 'a' | 'b') => usable.map((axis, i) => point(i, share(axis[key], axis.max)).join(',')).join(' ');
  return <svg className="radar" width={size + 60} height={size} viewBox="-30 0 320 260" role="img" aria-label="Radar chart">
    {[0.25, 0.5, 0.75, 1].map(ring => <polygon key={ring} points={usable.map((_, i) => point(i, ring).join(',')).join(' ')} fill="none" stroke="rgba(255,255,255,.08)" />)}
    {usable.map((_, i) => { const [x, y] = point(i, 1); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="rgba(255,255,255,.06)" />; })}
    <polygon points={shape('a')} fill="rgba(110,143,207,.28)" stroke="#6e8fcf" strokeWidth="2" />
    <polygon points={shape('b')} fill="rgba(221,164,72,.24)" stroke="#dda448" strokeWidth="2" />
    {usable.map((axis, i) => { const [x, y] = point(i, 1.2); return <text key={axis.label} x={x} y={y + 4} textAnchor="middle" fill="#9aa6b5" fontSize="11">{axis.label}</text>; })}
  </svg>;
}

/** Stacked bar of parts (e.g. 2K/3K/4K/5K rounds). */
export function Stack({ parts, total }: { parts: Array<{ value: number; color: string; label: string }>; total: number }) {
  if (!total) return <span className="stackbar" aria-hidden="true" />;
  return <span className="stackbar" role="img" aria-label={parts.map(part => `${part.label} ${part.value}`).join(', ')}>
    {parts.filter(part => part.value > 0).map(part => <i key={part.label} style={{ width: `${(part.value / total) * 100}%`, background: part.color }} title={`${part.label} ${part.value}`} />)}
  </span>;
}

/** Team or event logo that falls back to an initial tile when the image host refuses it. */
export function TeamLogo({ src, name, size = 20, className = '' }: { src?: string | null; name: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // An image can fail before hydration attaches onError; check once mounted.
  useEffect(() => { const img = ref.current; if (img && img.complete && img.naturalWidth === 0) { const timer = setTimeout(() => setFailed(true), 0); return () => clearTimeout(timer); } }, [src]);
  if (!src || failed) return <span className={`logo-ph ${className}`} style={{ width: size, height: size, fontSize: Math.round(size * 0.45) }} aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>;
  // eslint-disable-next-line @next/next/no-img-element -- remote logos from data providers, sizes are tiny
  return <img ref={ref} className={`logo-img ${className}`} src={src} alt="" width={size} height={size} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} style={{ width: size, height: size }} />;
}
