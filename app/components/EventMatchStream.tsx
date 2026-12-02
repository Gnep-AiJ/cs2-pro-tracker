"use client";
import { useState } from 'react';
import Image from 'next/image';
import { ArrowUpRight, CalendarDays, ChevronDown, ChevronRight } from 'lucide-react';
import Modal from './Modal';
import { useLanguage } from './LanguageProvider';
import { number, useDate } from './TrackerWorkspace';
import { fuzzyScore, type EventDetails } from '../lib/pro-events';

export default function EventMatchStream({ details, query, search = null, ranks }: { details: EventDetails; query: string; search?: React.ReactNode; ranks?: Map<string, number> }) {
  const { t, language } = useLanguage(), date = useDate();
  const [chosenFilter, setFilter] = useState<string | null>(null), [limit, setLimit] = useState(8), [selectedId, setSelected] = useState<string | null>(null);
  const all = details.matches.filter(m => !query || m.teams.some(team => fuzzyScore(query, [team.name]) > 0));
  const filter = chosenFilter || (all.some(m => m.status === 'running') ? 'running' : all.some(m => m.status === 'scheduled') || !details.matches.length ? 'scheduled' : 'finished');
  const selected = details.matches.find(m => m.id === selectedId) || null;
  const rows = all.filter(m => filter === 'all' || m.status === filter).sort((a, b) => filter === 'finished' ? (b.beginsAt || '').localeCompare(a.beginsAt || '') : (a.beginsAt || '').localeCompare(b.beginsAt || ''));
  const filters = [['running', t('Live', '进行中')], ['scheduled', t('Upcoming', '赛程')], ['finished', t('Results', '赛果')]].filter(([status]) => details.matches.some(match => match.status === status) || chosenFilter === status);
  if (filters.length > 1 || chosenFilter === 'all') filters.push(['all', t('All', '全部')]);
  const entrants = selected ? selected.teams.map(team => ({ team: team.name, players: details.players.filter(player => player.team.toLowerCase() === team.name.toLowerCase()) })).filter(team => team.players.length) : [];
  const streams = [...(selected?.streams || [])].sort((a,b)=>Number(b.main)-Number(a.main)||Number(b.language===language)-Number(a.language===language)).slice(0,2);
  // Logo hosts can refuse requests; drop a logo that fails instead of showing a broken frame.
  const [broken, setBroken] = useState<Set<string>>(() => new Set());
  const drop = (url: string) => setBroken(previous => new Set(previous).add(url));
  const hm=(value:string|null)=>value&&Number.isFinite(Date.parse(value))?new Intl.DateTimeFormat(language==='zh'?'zh-CN':'en-GB',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value)):'—';
  const name=(n:string)=>n==='TBA'?t('TBA','待定'):n;
  const dayLabel=(value:string|null)=>value&&Number.isFinite(Date.parse(value))?new Intl.DateTimeFormat(language==='zh'?'zh-CN':'en-GB',{timeZone:'Asia/Shanghai',month:'long',day:'numeric',weekday:'short'}).format(new Date(value)):t('Date TBA','日期待定');
  const groupByDay=(list:typeof rows)=>{const groups=new Map<string,typeof rows>();for(const m of list){const key=dayLabel(m.beginsAt);groups.set(key,[...(groups.get(key)||[]),m]);}return [...groups.entries()];};
  const live = all.filter(m => m.status === 'running').slice(0, 3);
  return <>
    {live.length > 0 && <div className="live-cards">{live.map(m => { const [x, y] = m.teams; return <button type="button" key={m.id} className="live-card" aria-haspopup="dialog" onClick={() => setSelected(m.id)}>
      <span className="live-tag">{t('Live', '进行中')}</span>
      <span className="live-duel"><span className="live-team">{x?.logo && !broken.has(x.logo) ? <Image src={x.logo} alt="" width={48} height={48} unoptimized referrerPolicy="no-referrer" onError={() => drop(x.logo!)} /> : <span className="live-ph">{(x?.name || '?').slice(0, 1)}</span>}<em>{name(x?.name || 'TBA')}</em></span><b className="num">{number(x?.score, 0)}<i>:</i>{number(y?.score, 0)}</b><span className="live-team">{y?.logo && !broken.has(y.logo) ? <Image src={y.logo} alt="" width={48} height={48} unoptimized referrerPolicy="no-referrer" onError={() => drop(y.logo!)} /> : <span className="live-ph">{(y?.name || '?').slice(0, 1)}</span>}<em>{name(y?.name || 'TBA')}</em></span></span>
      <small>{m.bestOf ? `BO${m.bestOf}` : ''} {m.round || ''}</small>
    </button>; })}</div>}
    <div className="fx-tools">{filters.length>1&&<div className="seg" role="group" aria-label={t('Match status','比赛状态')}>{filters.map(([id, label]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => { setFilter(id); setLimit(8); }}>{label}<small>{id === 'all' ? all.length : all.filter(m => m.status === id).length}</small></button>)}</div>}{search}</div>
    {!rows.length && <div className="empty"><CalendarDays size={22} /><span>{query && !all.length ? t('No team found.', '未找到战队。') : filter === 'scheduled' ? t('Next matchups not announced yet.', '后续对阵尚未公布。') : t('No matches here.', '暂无比赛。')}</span>{all.some(m => m.status === 'finished') && filter !== 'finished' && <button type="button" className="btn" onClick={() => setFilter('finished')}>{t('View results', '查看赛果')}</button>}</div>}
    <div className="days">{groupByDay(rows.slice(0, limit)).map(([day, list]) => <section className="day" key={day}>
      <h3 className="day-head"><span>{day}</span><small>{list.length}</small></h3>
      {list.map(m => { const [a, b] = m.teams; const done = m.status === 'finished' && a?.score != null && b?.score != null; const aw = done && a.score! > b.score!, bw = done && b.score! > a.score!; const team = (x: typeof a, side: 'a' | 'b', lost: boolean) => <span className={`gx-team ${side} ${lost ? 'is-loser' : ''}`}>
          {x?.logo && !broken.has(x.logo) ? <Image src={x.logo} alt="" width={32} height={32} unoptimized referrerPolicy="no-referrer" onError={() => drop(x.logo!)} /> : <span className="gx-ph">{(x?.name || '?').slice(0, 1)}</span>}
          <span className="gx-name"><em>{x ? name(x.name) : t('TBA', '待定')}</em>{x && ranks?.get(x.name.toLowerCase()) != null && <small className="vrs-chip">#{ranks.get(x.name.toLowerCase())}</small>}</span>
        </span>; return <button type="button" className={`gx ${m.status === 'running' ? 'is-live' : ''}`} key={m.id} aria-haspopup="dialog" onClick={() => setSelected(m.id)}>
        <span className="gx-time"><b>{hm(m.beginsAt)}</b><small>{m.bestOf ? `BO${m.bestOf}` : ''}</small></span>
        {team(a, 'a', bw)}
        <span className="gx-mid">{m.status === 'scheduled' ? <span className="vs">VS</span> : <strong className="num"><span className={bw ? 'lost' : ''}>{number(a?.score, 0)}</span><i>:</i><span className={aw ? 'lost' : ''}>{number(b?.score, 0)}</span></strong>}{m.status === 'running' ? <span className="live-tag">{t('Live', '进行中')}</span> : m.status === 'finished' ? <small>{t('Final', '完场')}</small> : null}</span>
        {team(b, 'b', aw)}
        <span className="gx-stage">{m.round ? m.round.replace(/^BO\d\s*/i, '').replace(/:\s*.*$/, '') : ''}</span>
        <ChevronRight size={16} />
      </button>; })}
    </section>)}</div>
    {rows.length > limit && <button type="button" className="more" onClick={() => setLimit(n => n + 10)}>{t('Show more', '加载更多')}<ChevronDown size={14} /></button>}
    <Modal open={!!selected} onClose={() => setSelected(null)} title={t('Match', '比赛详情')} id="event-match-title">{selected && <>
      {(() => { const [x, y] = selected.teams; const done = selected.status === 'finished' && x?.score != null && y?.score != null; const xw = done && x.score! > y.score!, yw = done && y.score! > x.score!; return <div className="room-head">
        <div className={`room-side is-a ${xw ? 'is-won' : ''}`}>{x?.logo && !broken.has(x.logo) && <Image className="room-logo" src={x.logo} alt="" width={40} height={40} unoptimized referrerPolicy="no-referrer" onError={() => drop(x.logo!)} />}<span className="room-name">{name(x?.name || 'TBA')}</span>{xw && <span className="room-sub"><b className="win-tag">{t('WIN', '胜')}</b></span>}</div>
        <div className="room-center"><strong className="num">{selected.status === 'scheduled' ? <i>VS</i> : <><span className={yw ? 'lost' : ''}>{number(x?.score, 0)}</span><i>:</i><span className={xw ? 'lost' : ''}>{number(y?.score, 0)}</span></>}</strong><span className="room-meta">{selected.status === 'running' ? <span className="live-tag">{t('Live', '进行中')}</span> : <small>{date(selected.beginsAt, true)}</small>}{selected.bestOf ? <small>BO{selected.bestOf}</small> : null}</span></div>
        <div className={`room-side is-b ${yw ? 'is-won' : ''}`}>{y?.logo && !broken.has(y.logo) && <Image className="room-logo" src={y.logo} alt="" width={40} height={40} unoptimized referrerPolicy="no-referrer" onError={() => drop(y.logo!)} />}<span className="room-name">{name(y?.name || 'TBA')}</span>{yw && <span className="room-sub"><b className="win-tag">{t('WIN', '胜')}</b></span>}</div>
      </div>; })()}
      {selected.round ? <div className="sb-meta"><span>{selected.round}</span></div> : null}
      {!!selected.maps?.length && <div className="maps-list">{selected.maps.map(map => <div key={map.id}><strong>{map.name || `${t('Map', '地图')} ${map.position}`}</strong><span>{map.status==='running'?t('Live','进行中'):map.status==='finished'?t('Finished','已结束'):t('Upcoming','未开始')}</span><b>{map.winnerId ? selected.teams.find(team=>team.id===map.winnerId)?.name||'—' : '—'}</b></div>)}</div>}
      {entrants.length>0&&<details className="fold"><summary>{t('Rosters', '阵容')}<ChevronDown size={15} /></summary><div className="fold-body rosters">{entrants.map(team => <div key={team.team}><strong>{team.team}</strong>{team.players.map(player=>player.name).join('、')}</div>)}</div></details>}
      <div className="dialog-actions">{streams.map(stream=><a className={`btn ${stream.main?'btn-primary':''}`} key={stream.url} href={stream.url} target="_blank" rel="noreferrer">{t('Watch','观看直播')} {stream.language.toUpperCase()}<ArrowUpRight size={15}/></a>)}{selected.sourceUrl&&<a className="btn" href={selected.sourceUrl} target="_blank" rel="noreferrer">{t('Source', '来源')}<ArrowUpRight size={15} /></a>}</div>
      <p className="foot flush"><span>{selected.provider === 'PandaScore' ? 'PandaScore' : 'HLTV'}</span><span>{date(details.observedAt, true)}</span>{details.saved&&<span>{t('Saved','历史记录')}</span>}</p>
    </>}</Modal>
  </>;
}
