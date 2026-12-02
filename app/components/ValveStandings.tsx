"use client";
import { useState } from 'react';
import { TeamLogo } from './Viz';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import snapshot from '../data/valve-snapshot.json';
import { useLanguage } from './LanguageProvider';
import { useResource, useDate } from './TrackerWorkspace';
import type { StandingsFeed } from '../lib/tracker-types';

/** Valve Regional Standings. `compact` renders the top 10 for the side rail. */
export default function ValveStandings({ compact = false, onOpen, logos, feed: provided, pending = false }: { compact?: boolean; onOpen?: () => void; logos?: Map<string, string>; feed?: StandingsFeed; pending?: boolean }) {
  const { t } = useLanguage(), date = useDate();
  const [limit, setLimit] = useState(30);
  const resource = useResource<StandingsFeed>(provided ? null : '/api/events/standings', snapshot as StandingsFeed), feed = provided || resource.data || snapshot as StandingsFeed;
  const saved = feed.stale || resource.error;
  const logo = (name: string) => <TeamLogo src={logos?.get(name.toLowerCase())} name={name} />;
  if (compact) return <section className="panel" aria-labelledby="vrs-title">
    <div className="panel-head"><h2 id="vrs-title">{t('Valve ranking', 'Valve 排名')}</h2><span className="link">{pending ? '' : feed.snapshotDate}</span></div>
    {pending ? <div className="vrs" aria-busy="true">{Array.from({ length: 10 }, (_, i) => <div className="sk-line" key={i} />)}</div> : <div className="vrs">{feed.items.slice(0, 10).map(team => <div className={`vrs-row ${team.rank <= 3 ? 'top' : ''}`} key={team.rank}><b>{team.rank}</b><a href={team.sourceUrl} target="_blank" rel="noreferrer">{logo(team.name)}{team.name}</a><span>{team.points.toLocaleString()}</span></div>)}</div>}
    {onOpen && <button type="button" className="more" aria-haspopup="dialog" onClick={onOpen}>{t('Full ranking', '完整排名')}</button>}
  </section>;
  return <div className="vrs-full">
    <p className="foot flush"><span>{saved ? t('Saved standings', '历史排名') : t('Official standings', '官方排名')}</span><span>{feed.snapshotDate}</span>{feed.updatedAt && <span>{t('Checked', '检查于')} {date(feed.updatedAt, true)}</span>}<a href={feed.sourceUrl} target="_blank" rel="noreferrer">Valve<ArrowUpRight size={12} /></a></p>
    <div className="vrs">{feed.items.slice(0, limit).map(team => <div className={`vrs-row ${team.rank <= 3 ? 'top' : ''}`} key={team.rank}><b>{team.rank}</b><span className="vrs-team"><a href={team.sourceUrl} target="_blank" rel="noreferrer">{team.name}</a><small>{team.roster.join('、')}</small></span><span>{team.points.toLocaleString()}</span></div>)}</div>
    {feed.items.length > limit && <button type="button" className="more" onClick={() => setLimit(n => n + 30)}>{t('Show more', '加载更多')}<ChevronDown size={15} /></button>}
  </div>;
}
