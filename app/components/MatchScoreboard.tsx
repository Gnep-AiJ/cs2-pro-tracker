"use client";
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowUpRight, ChevronDown, Download } from 'lucide-react';
import MapBadge from './MapBadge';
import { LevelRing, Meter, Stack } from './Viz';
import { useLanguage } from './LanguageProvider';
import { Notice, number, useDate, useResource } from './TrackerWorkspace';
import type { AdvancedStats } from '../lib/pro-lab';
import { extraScoreMetrics, roomLeaders, roomScoreColumns, roomStat } from '../lib/scoreboard-view';

export type ScorePlayer = Partial<AdvancedStats> & { id: string; nickname: string; avatar?: string | null; level?: number | null; kills: number | null; deaths: number | null; assists: number | null; kd: number | null; kr: number | null; adr: number | null; headshotPercent: number | null; mvps?: number | null };
export type ScoreTeam = { name: string; score: number | null; won: boolean; players: ScorePlayer[]; firstHalfScore?: number | null; secondHalfScore?: number | null; overtimeScore?: number | null };
export type MatchDetails = { id: string; competitionName: string; map: string | null; playedAt: string | null; region: string | null; status?: string; durationMinutes?: number | null; faceitUrl?: string | null; demoUrl?: string | null; scoreboard: ScoreTeam[]; maps?: Array<{ map: string | null; scoreboard: ScoreTeam[] }>; statsAvailable?: boolean };

export function Scoreboard({ match, playerId = '' }: { match: MatchDetails; playerId?: string }) {
  const { t, language } = useLanguage(), date = useDate();
  const [selected, setSelected] = useState(0);
  const maps = match.maps?.length ? match.maps : [{ map: match.map, scoreboard: match.scoreboard }];
  const mapIndex = Math.min(selected, maps.length - 1);
  const current = maps[mapIndex];
  const teams = current?.scoreboard || [];
  const everyone = teams.flatMap(team => team.players);
  const columns = roomScoreColumns(everyone);
  const leaders = roomLeaders(everyone, columns);
  const maxAdr = Math.max(1, ...everyone.map(p => p.adr ?? 0));
  const mainKeys = new Set<string>(columns.map(column => column.key));
  const extras = everyone.map(player => ({ player, metrics: extraScoreMetrics(player).filter(metric => !mainKeys.has(metric.key)) })).filter(row => row.metrics.length);
  const [a, b] = teams;
  const half = (team: ScoreTeam) => team.firstHalfScore != null && team.secondHalfScore != null ? `${number(team.firstHalfScore, 0)} / ${number(team.secondHalfScore, 0)}${(team.overtimeScore ?? 0) > 0 ? ` OT ${team.overtimeScore}` : ''}` : null;
  const side = (team: ScoreTeam, i: number) => <div className={`room-side ${i ? 'is-b' : 'is-a'} ${team.won ? 'is-won' : ''}`}><span className="room-roster">{team.players.slice(0, 5).map((p, n) => p.avatar ? <Image key={p.id || n} className="ava" src={p.avatar} alt="" width={30} height={30} unoptimized /> : <span key={p.id || n} className="ava ava-mono">{(p.nickname || '?').slice(0, 1)}</span>)}</span><span className="room-name">{team.name}</span><span className="room-sub">{team.won && <b className="win-tag">{t('WIN', '胜')}</b>}{half(team) && <small>{t('Halves', '半场')} {half(team)}</small>}</span></div>;
  return <>
    {maps.length > 1 && <div className="sb-maps" role="group" aria-label={t('Maps', '地图')}>{maps.map((m, i) => <button type="button" key={i} aria-pressed={mapIndex === i} onClick={() => setSelected(i)}><MapBadge map={m.map || `${t('Map', '地图')} ${i + 1}`} /></button>)}</div>}
    {teams.length === 2 ? <div className="room-head">
      {side(a, 0)}
      <div className="room-center"><strong className="num"><span className={b.won ? 'lost' : ''}>{number(a.score, 0)}</span><i>:</i><span className={a.won ? 'lost' : ''}>{number(b.score, 0)}</span></strong><span className="room-meta">{current?.map && <MapBadge map={current.map} />}{match.durationMinutes != null && <small>{match.durationMinutes} {t('min', '分钟')}</small>}</span></div>
      {side(b, 1)}
    </div> : !teams.length && <Notice>{t('No match data', '暂无对局数据')}</Notice>}
    <div className="sb-meta"><span>{match.competitionName}</span><time>{date(match.playedAt, true)}</time>{match.region && <span>{match.region}</span>}</div>
    {match.statsAvailable === false && <Notice>{t('Player statistics unavailable', '暂无选手统计')}</Notice>}
    {teams.map((team, i) => <section className={`room-team ${i === 1 ? 'is-b' : 'is-a'}`} key={i} aria-label={team.name}>
      <div className="table-wrap"><table className="table room-table">
        <thead><tr><th scope="col"><div className="room-th"><span className="room-team-name">{team.name}</span>{team.won && <b className="win-tag">{t('WIN', '胜')}</b>}</div></th>{columns.map(column => <th scope="col" key={column.key}>{column.label}</th>)}</tr></thead>
        <tbody>{[...team.players].sort((x, y) => (roomStat(y, 'kills') ?? -1) - (roomStat(x, 'kills') ?? -1)).map((p, n) => <tr className={p.id === playerId ? 'is-me' : ''} key={p.id || n}>
          <td><Link href={`/players/${encodeURIComponent(p.nickname || 'player')}?lang=${language}&playerId=${encodeURIComponent(p.id)}`}>{p.avatar ? <Image className="ava" src={p.avatar} alt="" width={32} height={32} unoptimized /> : <span className="ava ava-mono">{(p.nickname || '?').slice(0, 1)}</span>}<span className="nm">{p.nickname || t('Unknown player', '未知选手')}</span><LevelRing level={p.level} size={24} /></Link></td>
          {columns.map(column => { const value = roomStat(p, column.key); const lead = value != null && leaders.get(column.key) === value; const sign = column.key === 'plusMinus' && value != null ? (value > 0 ? 'pos' : value < 0 ? 'neg' : '') : ''; return <td key={column.key} className={`${lead ? 'lead' : ''} ${sign}`}>{value == null ? '—' : `${column.key === 'plusMinus' && value > 0 ? '+' : ''}${number(value, column.digits, column.suffix || '')}`}{column.key === 'adr' && value != null && <Meter value={value} max={maxAdr} className={lead ? 'is-lead' : ''} />}</td>; })}
        </tr>)}</tbody>
      </table></div>
    </section>)}
    {!!extras.length && <details className="fold room-more"><summary>{t('More stats', '更多数据')}<ChevronDown size={15} /></summary><div className="table-wrap"><table className="table more-table">
      <thead><tr><th>{t('Player', '选手')}</th><th>{t('Opening kills', '首杀')}</th><th>{t('Entries', '破点')}</th><th>1v1</th><th>1v2</th><th>{t('Utility ADR', '道具 ADR')}</th><th>{t('Flashed', '致盲')}</th><th className="wide">{t('Multi-kills', '多杀')} <span className="mk-legend"><i className="k2" />2K<i className="k3" />3K<i className="k4" />4K<i className="k5" />5K</span></th></tr></thead>
      <tbody>{teams.map((team, ti) => team.players.map((p, n) => { const pair = (w?: number | null, c?: number | null) => w != null && c != null ? `${w}/${c}` : '—'; const k2 = p.doubleKills ?? 0, k3 = p.tripleKills ?? 0, k4 = p.quadroKills ?? 0, k5 = p.pentaKills ?? 0; return <tr key={`${ti}-${p.id || n}`} className={n === 0 ? `team-start ${ti ? 'is-b' : 'is-a'}` : ti ? 'is-b' : 'is-a'}>
        <td><span className="who-cell">{p.avatar ? <Image className="ava" src={p.avatar} alt="" width={24} height={24} unoptimized /> : <span className="ava ava-mono">{(p.nickname || '?').slice(0, 1)}</span>}<span>{p.nickname}</span></span></td>
        <td>{p.firstKills ?? '—'}</td><td>{pair(p.entryWins, p.entryCount)}</td><td>{pair(p.clutch1Wins, p.clutch1Count)}</td><td>{pair(p.clutch2Wins, p.clutch2Count)}</td><td>{p.utilityAdr != null ? number(p.utilityAdr, 1) : '—'}</td><td>{p.enemiesFlashed ?? '—'}</td>
        <td className="wide"><span className="mk"><Stack total={Math.max(1, ...everyone.map(x => (x.doubleKills ?? 0) + (x.tripleKills ?? 0) + (x.quadroKills ?? 0) + (x.pentaKills ?? 0)))} parts={[{ value: k2, color: '#6e8fcf', label: '2K' }, { value: k3, color: '#4cc38a', label: '3K' }, { value: k4, color: '#dda448', label: '4K' }, { value: k5, color: '#ff5500', label: '5K' }]} /><small className="num">{k2 + k3 + k4 + k5}</small></span></td>
      </tr>; }))}</tbody>
    </table></div></details>}
    <div className="dialog-actions"><a className="btn btn-primary" href={`https://www.faceit.com/en/cs2/room/${encodeURIComponent(match.id)}`} target="_blank" rel="noreferrer">{t('FACEIT room', 'FACEIT 房间')}<ArrowUpRight size={15} /></a>{match.demoUrl && /^https:\/\//.test(match.demoUrl) && <a className="btn" href={match.demoUrl} target="_blank" rel="noreferrer"><Download size={15} />Demo</a>}</div>
  </>;
}
export default function MatchScoreboard({ matchId, playerId = '' }: { matchId: string; playerId?: string }) {
  const { t } = useLanguage();
  const resource = useResource<{ match: MatchDetails }>(`/api/matches/${encodeURIComponent(matchId)}${playerId ? `?playerId=${encodeURIComponent(playerId)}` : ''}`);
  return resource.loading ? <Notice loading>{t('Loading scoreboard', '读取记分板')}</Notice> : resource.error || !resource.data?.match ? <Notice retry={resource.refresh}>{t('Scoreboard unavailable.', '记分板暂不可用。')}<a href={`https://www.faceit.com/en/cs2/room/${encodeURIComponent(matchId)}`} target="_blank" rel="noreferrer">FACEIT<ArrowUpRight size={14} /></a></Notice> : <Scoreboard key={matchId} match={resource.data.match} playerId={playerId} />;
}
