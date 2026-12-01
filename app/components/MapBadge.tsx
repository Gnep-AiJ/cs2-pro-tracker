const tones: Record<string, [string, string]> = {
  mirage: ['sand', 'Mirage'], dust2: ['sand', 'Dust2'], ancient: ['forest', 'Ancient'], anubis: ['teal', 'Anubis'],
  nuke: ['steel', 'Nuke'], train: ['copper', 'Train'], inferno: ['copper', 'Inferno'], vertigo: ['steel', 'Vertigo'],
  overpass: ['forest', 'Overpass'], cache: ['forest', 'Cache'],
};
export function mapLabel(map: string | null) {
  const key = (map || '').toLowerCase().replace(/^de_/, '');
  return tones[key]?.[1] || map || 'CS2';
}
export default function MapBadge({ map }: { map: string | null; compact?: boolean }) {
  const key = (map || '').toLowerCase().replace(/^de_/, '');
  const [tone, label] = tones[key] || ['steel', map || 'CS2'];
  return <span className={`map map-${tone}`}><i aria-hidden="true" />{label}</span>;
}
