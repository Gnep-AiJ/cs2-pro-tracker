"use client";
import { useEffect, useState } from 'react';
import Image from 'next/image';
import { ArrowUpRight, ChevronDown, ChevronRight, GitCompareArrows, Search, Trophy, UserSearch, X } from 'lucide-react';
import MapBadge, { mapLabel } from './MapBadge';
import SiteHeader from './SiteHeader';
import { useLanguage } from './LanguageProvider';
import { FaceitData, Notice, number, useDate, useResource } from './TrackerWorkspace';
import FaceitLeaderboard from './FaceitLeaderboard';
import PlayerComparison from './PlayerComparison';
import Modal from './Modal';
import MatchScoreboard from './MatchScoreboard';
import snapshot from '../data/pro-lab-snapshot.json';
import type { LabFeed } from '../lib/pro-lab';
import { savedMatchFeed, selectMatches, type FaceitMatch, type MatchFeed } from '../lib/faceit-matches';

const initial = savedMatchFeed(snapshot as LabFeed);
type Tool = 'rankings' | 'compare' | 'players' | null;
const teamName = (name: string | null | undefined) => (name || '').replace(/^team_/, '');

function Avatars({ match, max = 4 }: { match: FaceitMatch; max?: number }) {
  return <span className="ava-stack">{match.tracked.slice(0, max).map(p => p.avatar ? <Image key={p.id} className="ava" src={p.avatar} alt="" width={24} height={24} unoptimized /> : <span key={p.id} className="ava ava-mono">{p.display.slice(0, 1)}</span>)}</span>;
}
function Who({ match }: { match: FaceitMatch }) {
  const names = match.tracked.map(p => p.display);
  return <span className="who"><Avatars match={match} /><span>{names.slice(0, 3).join('、')}{names.length > 3 ? ` +${names.length - 3}` : ''}</span></span>;
}
function Duel({ match }: { match: FaceitMatch }) {
  const [a, b] = match.teams;
  if (match.teams.length !== 2 || !a?.name || !b?.name) return null;
  return <span className="duel"><span className="a">{teamName(a.name)}</span><b className="num">{number(a.score, 0)}<i>:</i>{number(b.score, 0)}</b><span className="b">{teamName(b.name)}</span></span>;
}
function Featured({ match, onOpen }: { match: FaceitMatch; onOpen: () => void }) {
  const { t } = useLanguage(), date = useDate();
  const [a, b] = match.teams;
  const scored = match.teams.length === 2 && a?.name && b?.name;
  const aLost = scored && a.score != null && b.score != null && a.score < b.score, bLost = scored && a.score != null && b.score != null && b.score < a.score;
  return <button type="button" className="feature" aria-haspopup="dialog" onClick={onOpen}>
    <span className="feature-ghost" aria-hidden="true">{mapLabel(match.map)}</span>
    <span className="feature-top"><span className="faceit-tag">{t('Featured', '精选对局')}</span><MapBadge map={match.map} /><span>{match.competition || 'FACEIT'}</span><time>{date(match.playedAt, true)}</time></span>
    {scored ? <span className="scoreline">
      <span className="side side-a"><strong>{teamName(a.name)}</strong></span>
      <span className="score num"><span className={aLost ? 'lost' : ''}>{number(a.score, 0)}</span><i>:</i><span className={bLost ? 'lost' : ''}>{number(b.score, 0)}</span></span>
      <span className="side side-b"><strong>{teamName(b.name)}</strong></span>
    </span> : <span className="scoreline"><span className="side side-a"><strong>{match.tracked.map(p => p.display).join('、')}</strong></span></span>}
    <span className="feature-bottom"><Avatars match={match} max={6} /><span className="names">{match.tracked.map(p => <span key={p.id}>{p.display}</span>)}</span><span className="go">{t('Scoreboard', '记分板')}<ChevronRight size={15} /></span></span>
  </button>;
}
export default function FaceitWorkspace({ initialTool = null }: { initialTool?: Tool }) {
  const { t } = useLanguage(), date = useDate();
  const resource = useResource<MatchFeed>('/api/faceit/matches', initial), feed = resource.data || initial;
  const [query, setQuery] = useState(''), [playerId, setPlayerId] = useState(''), [order, setOrder] = useState('recent'), [limit, setLimit] = useState(8);
  const [tool, setTool] = useState<Tool>(initialTool), [matchId, setMatchId] = useState<string | null>(null);
  useEffect(() => {
    const refresh = resource.refresh;
    const timer = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 120000);
    return () => clearInterval(timer);
  }, [resource.refresh]);
  useEffect(() => {
    function readUrl() {
      const params = new URL(location.href).searchParams;
      const section = params.get('section');
      const room = params.get('match') && /^[a-zA-Z0-9-]{8,80}$/.test(params.get('match')!) ? params.get('match') : null;
      setTool(room ? null : section === 'compare' ? 'compare' : section === 'rankings' ? 'rankings' : section === 'players' ? 'players' : initialTool);
      setMatchId(room);
    }
    const timer = setTimeout(readUrl, 0);
    window.addEventListener('popstate', readUrl);
    return () => { clearTimeout(timer); window.removeEventListener('popstate', readUrl); };
  }, [initialTool]);
  function openTool(next: Tool) {
    setTool(next);
    const url = new URL(location.href);
    if (next) { setMatchId(null); url.searchParams.delete('match'); url.searchParams.set('section', next); }
    else url.searchParams.delete('section');
    history.replaceState(history.state, '', url);
  }
  function openMatch(id: string | null) {
    setMatchId(id);
    const url = new URL(location.href);
    url.searchParams.delete('section');
    if (id) setTool(null);
    if (id) url.searchParams.set('match', id); else url.searchParams.delete('match');
    history.replaceState(history.state, '', url);
  }
  function pickPlayer(id: string) { setPlayerId(current => current === id ? '' : id); setQuery(''); setLimit(8); }
  const matches = selectMatches(feed.items, query, 'all', order, null, playerId);
  // Featured = the match with the most tracked pros, but only from the last 48 hours of the feed,
  // so a week-old match never sits above yesterday's games.
  const newest = Date.parse(matches[0]?.playedAt || '');
  const fresh = Number.isFinite(newest) ? matches.filter(m => newest - Date.parse(m.playedAt || '') <= 48 * 3600000) : matches.slice(0, 1);
  const featured = matches.length > 1 && !query.trim() && !playerId && order === 'recent' ? selectMatches(fresh, '', 'all', 'featured', null)[0] : null;
  const recent = featured ? matches.filter(match => match.id !== featured.id) : matches;
  const players = [...new Map(feed.items.flatMap(m => m.tracked).map(p => [p.id, p])).values()].map(p => ({ ...p, count: feed.items.filter(m => m.tracked.some(person => person.id === p.id)).length })).sort((a, b) => b.count - a.count || a.display.localeCompare(b.display));
  const saved = !['ready', 'partial'].includes(feed.status) || resource.error;
  const title = tool === 'compare' ? t('Compare players', '选手对比') : tool === 'rankings' ? t('Rankings', '榜单') : t('Find a player', '查找选手');
  const avatar = (p: { avatar: string | null; display: string }) => p.avatar ? <Image className="ava" src={p.avatar} alt="" width={28} height={28} unoptimized /> : <span className="ava ava-mono">{p.display.slice(0, 1)}</span>;
  return <div className="shell sec-faceit"><SiteHeader activeHref="/faceit" onRefresh={resource.refresh} refreshing={resource.loading} refreshLabel={t('Refresh matches', '刷新对局')} /><main className="page">
    <div className="head">
      <div className="head-title"><h1>{t('FACEIT matches', 'FACEIT 对局')}</h1><div className="head-meta" role="status"><span><i className={`dot ${saved ? 'is-saved' : ''}`} />{resource.loading ? t('Updating', '更新中') : saved ? t('Saved', '历史记录') : feed.status === 'partial' ? t('Partial', '部分更新') : t('Live feed', '实时')}</span><time>{date(feed.observedAt, true)}</time><span>{feed.coverage.returned} {t('pros tracked', '名职业选手')}</span></div></div>
      <div className="head-actions"><button type="button" className="btn tint-gold" onClick={() => openTool('rankings')} aria-haspopup="dialog"><Trophy size={16} />{t('Rankings', '榜单')}</button><button type="button" className="btn tint-blue" onClick={() => openTool('compare')} aria-haspopup="dialog"><GitCompareArrows size={16} />{t('Compare', '对比')}</button><button type="button" className="btn tint-orange" onClick={() => openTool('players')} aria-haspopup="dialog"><UserSearch size={16} />{t('Find player', '查找选手')}</button></div>
    </div>
    {resource.error && <div className="panel"><Notice retry={resource.refresh}>{t('Update failed. Showing saved matches.', '更新失败，显示历史记录。')}</Notice></div>}
    <div className="layout">
      <div className="stack">
        {featured && <Featured match={featured} onOpen={() => openMatch(featured.id)} />}
        <section className="panel primary" aria-labelledby="match-stream-title">
          <div className="panel-head"><h2 id="match-stream-title">{t('Recent matches', '近期对局')}<small>{recent.length}</small></h2><div className="seg" role="group" aria-label={t('Match order', '对局排序')}><button type="button" aria-pressed={order === 'recent'} onClick={() => { setOrder('recent'); setLimit(8); }}>{t('Latest', '最新')}</button><button type="button" aria-pressed={order === 'featured'} onClick={() => { setOrder('featured'); setLimit(8); }}>{t('Most pros', '多人同局')}</button></div></div>
          <div className="fx-tools"><label className="field grow"><Search size={16} /><input type="search" value={query} maxLength={60} placeholder={t('Player, team or map', '选手、战队或地图')} aria-label={t('Search matches', '搜索对局')} onChange={e => { setQuery(e.target.value); setLimit(8); }} />{query && <button type="button" aria-label={t('Clear search', '清空搜索')} onClick={() => { setQuery(''); setLimit(8); }}><X size={15} /></button>}</label></div>
          <div className="chip-scroll" role="group" aria-label={t('Filter by player', '按选手筛选')}><button type="button" className="all" aria-pressed={!playerId} onClick={() => { setPlayerId(''); setLimit(8); }}>{t('All', '全部')}</button>{players.map(p => <button type="button" key={p.id} aria-pressed={playerId === p.id} onClick={() => pickPlayer(p.id)}>{avatar(p)}{p.display}</button>)}</div>
          <div className="rows">{recent.slice(0, limit).map(m => <button type="button" className="row" aria-haspopup="dialog" key={m.id} onClick={() => openMatch(m.id)}><MapBadge map={m.map} /><span className="row-teams"><Duel match={m} /><Who match={m} /></span><span className="row-meta"><b>{date(m.playedAt, true)}</b><span>{m.status === 'FINISHED' ? t('Finished', '已结束') : t('Recorded', '已记录')}</span></span><ChevronRight size={16} /></button>)}</div>
          {!matches.length && <div className="empty"><Search size={22} />{t('No matches. Try another name.', '没有对局，换个名字试试。')}</div>}
          {recent.length > limit && <button type="button" className="more" onClick={() => setLimit(n => n + 10)}>{t('Show more', '加载更多')}<ChevronDown size={16} /></button>}
        </section>
      </div>
      <aside className="rail rail-players">
        <section className="panel" aria-labelledby="player-rail-title"><div className="panel-head"><h2 id="player-rail-title">{t('Players', '选手')}<small>{players.length}</small></h2>{playerId && <button type="button" className="link" onClick={() => setPlayerId('')}>{t('Clear', '清除')}<X size={13} /></button>}</div>
          <div className="plist" role="group" aria-label={t('Filter by player', '按选手筛选')}>{players.map(p => <button type="button" className="pitem" key={p.id} aria-pressed={playerId === p.id} onClick={() => pickPlayer(p.id)}>{avatar(p)}<strong>{p.display}</strong><small>{p.count}</small></button>)}</div>
        </section>
      </aside>
    </div>
    <p className="foot"><span>FACEIT Data API</span><span>{feed.coverage.returned}/{feed.coverage.requested} {t('accounts', '个账号')}</span><span>{t('Last 10 matches each', '每人最近 10 场')}</span><a href="https://docs.faceit.com/docs/data-api/" target="_blank" rel="noreferrer">{t('Docs', '接口说明')}<ArrowUpRight size={12} /></a></p>
    <Modal open={!!matchId} onClose={() => openMatch(null)} title={t('Match details', '对局详情')} id="match-details-title">{matchId && <MatchScoreboard key={matchId} matchId={matchId} />}</Modal>
    <Modal open={!!tool} onClose={() => openTool(null)} title={title} id="faceit-tool-title">
      {tool === 'rankings' && <FaceitLeaderboard />}
      {tool === 'compare' && <PlayerComparison domain="faceit" />}
      {tool === 'players' && <FaceitData query="" />}
    </Modal>
  </main></div>;
}
