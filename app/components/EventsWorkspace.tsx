"use client";
import {useEffect,useState} from 'react';
import Image from 'next/image';
import {ArrowDownUp,ArrowUpRight,BarChart3,ChevronDown,Search,Trophy,X} from 'lucide-react';
import SiteHeader from './SiteHeader';
import {useLanguage} from './LanguageProvider';
import {useResource,Notice,number,useDate} from './TrackerWorkspace';
import PlayerComparison from './PlayerComparison';
import Modal from './Modal';
import EventChooser from './EventChooser';
import EventMatchStream from './EventMatchStream';
import ValveStandings from './ValveStandings';
import {eventMetric,rankEventPlayers,type EventMetric} from '../lib/player-boards';
import snapshot from '../data/pro-events-snapshot.json';
import {fuzzyScore,type ProEventsFeed,type EventPlayer,type BigEvent,type EventDetails} from '../lib/pro-events';
type EventSection='data'|'rankings'|'compare';

function EventLogo({event}:{event:BigEvent}) {const [failed,setFailed]=useState(false);return event.logo&&!failed?<Image className="ev-logo" src={event.logo} alt="" width={56} height={56} unoptimized referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>:<span className="ev-logo"><Trophy size={24}/></span>;}
const eventMetrics:EventMetric[]=['rating','score','adr','kd','kast','kills'];
function availableMetrics(players:EventPlayer[],minimum=5){return eventMetrics.filter(metric=>rankEventPlayers(players,metric,minimum).length>0);}
function PlayerLedger({details,query,onCompare}:{details:EventDetails;query:string;onCompare:(p:EventPlayer)=>void}) {
  const {t}=useLanguage(); const [chosenMetric,setMetric]=useState<EventMetric|null>(null),[minimum,setMinimum]=useState(5);
  const metrics=availableMetrics(details.players),metric=chosenMetric&&metrics.includes(chosenMetric)?chosenMetric:metrics[0]||'adr';
  const ranked=rankEventPlayers(details.players,metric,minimum),indexed=new Map(ranked.map(r=>[r.player.id,r]));
  const rows=ranked.map(r=>r.player).filter(p=>fuzzyScore(query,[p.name,p.team])>0);
  const label=metric==='rating'?'HLTV Rating':metric==='score'?'ENSI /10':metric==='kd'?'K/D':metric==='kast'?'KAST':metric==='kills'?t('Kills','击杀'):'ADR',suffix=metric==='kast'?'%':'';
  const digits=metric==='kd'||metric==='score'||metric==='rating'?2:metric==='kills'?0:1;
  return <>
    <div className="toolbar"><div className="seg" role="group" aria-label={t('Metric','指标')}>{[['rating','Rating'],['score','ENSI'],['adr','ADR'],['kd','K/D'],['kast','KAST'],['kills',t('Kills','击杀')]].filter(([id])=>metrics.includes(id as EventMetric)).map(([id,name])=><button type="button" key={id} aria-pressed={metric===id} onClick={()=>setMetric(id as EventMetric)}>{name}</button>)}</div><select aria-label={t('Minimum maps','最低地图数')} value={minimum} onChange={e=>setMinimum(Number(e.target.value))}>{[5,10].map(n=><option key={n} value={n}>{t('Min','至少')} {n} {t('maps','图')}</option>)}</select></div>
    <div className="panel table-wrap lb"><table className="table"><thead><tr><th>#</th><th>{t('Player','选手')}</th><th>{label}</th><th>{t('Maps','图数')}</th><th></th></tr></thead><tbody>{rows.slice(0,20).map(p=>{const row=indexed.get(p.id),value=eventMetric(p,metric);return <tr key={p.id}><td><span className={`rank p${row?.rank}`}>{row?row.rank:'—'}</span></td><td><span className="who-cell">{p.avatar?<Image className="ava" src={p.avatar} width={28} height={28} alt="" unoptimized/>:<span className="ava ava-mono">{p.name.slice(0,1)}</span>}<span>{p.name}<small className="ps-ctx block">{p.team}</small></span></span></td><td className="td-active">{number(value,digits,suffix)}</td><td className="td-dim">{(metric==='rating'?p.ratingMaps:p.maps)??'—'}</td><td>{metrics.some(m=>rankEventPlayers(details.players,m).length>=2)&&<button type="button" className="btn btn-ghost" aria-label={t('Compare','对比')} onClick={()=>onCompare(p)}><ArrowDownUp size={14}/></button>}</td></tr>;})}</tbody></table>
    {!rows.length&&<Notice>{t('No matching players','暂无匹配选手')}</Notice>}</div>
  </>;
}
export default function EventsWorkspace() {
  const {language,t}=useLanguage(),date=useDate();
  const [requestedEvent,setEventId]=useState<string|null>(null),[section,setSection]=useState<EventSection>('data'),[query,setQuery]=useState(''),[comparePlayer,setComparePlayer]=useState<string|null>(null),[valveOpen,setValveOpen]=useState(false);
  useEffect(()=>{const params=new URL(location.href).searchParams;const e=params.get('event'),s=params.get('section');const timer=setTimeout(()=>{if(e&&/^(?:ps-)?\d{1,8}$/.test(e))setEventId(e);if(['data','rankings','compare'].includes(s||''))setSection(s as EventSection);},0);return()=>clearTimeout(timer);},[]);
  const fallbackId=requestedEvent||snapshot.events[0].id;
  const stored=snapshot.details[fallbackId as keyof typeof snapshot.details];
  const initial={events:snapshot.events,details:stored?{...stored,saved:true,statsSaved:true}:{id:fallbackId,matches:[],players:[],maps:[],observedAt:snapshot.observedAt,statsObservedAt:null,sourceUrl:'',statsUrl:null,saved:true,statsSaved:true},observedAt:snapshot.observedAt,saved:true} as ProEventsFeed;
  const resource=useResource<ProEventsFeed>(`/api/events/catalogue${requestedEvent?`?event=${requestedEvent}`:''}`,initial);
  const [firstData]=useState(initial);
  const [eventCatalogue,setEventCatalogue]=useState<BigEvent[]>(snapshot.events as BigEvent[]);
  const observedEvents=resource.data?.events;
  useEffect(()=>{if(!observedEvents)return;const timer=setTimeout(()=>setEventCatalogue(observedEvents),0);return()=>clearTimeout(timer);},[observedEvents]);
  const refresh=resource.refresh;
  useEffect(()=>{const timer=setInterval(()=>{if(document.visibilityState==='visible')refresh();},300000);return()=>clearInterval(timer);},[refresh]);
  const feed=resource.data||initial,eventId=feed.details.id,events=resource.data?.events||eventCatalogue,event:BigEvent=events.find(e=>e.id===eventId)||snapshot.events.find(e=>e.id===eventId) as BigEvent||{id:eventId,name:t('Loading event…','读取赛事…'),startsAt:'',endsAt:'',location:'',prize:'',teams:null,logo:null,sourceUrl:'https://www.pandascore.co/',selection:'PandaScore S/A',statsUrl:null};
  const hasPerformance=availableMetrics(feed.details.players).length>0,canCompare=eventMetrics.some(metric=>rankEventPlayers(feed.details.players,metric).length>=2);
  const usdPrize=/^(\d+(?:\.\d+)?) United States Dollar$/.exec(event.prize||'');
  const prizeLabel=usdPrize?'$'+Number(usdPrize[1]).toLocaleString(language==='zh'?'zh-CN':'en-US'):event.prize;
  const activeSection=section==='rankings'&&hasPerformance||section==='compare'&&canCompare?section:'data';
  function switchSection(id:EventSection){setSection(id);const url=new URL(location.href);url.searchParams.set('event',eventId);url.searchParams.set('section',id);history.replaceState(history.state,'',url);}
  function chooseEvent(id:string){setEventId(id);setSection('data');setQuery('');setComparePlayer(null);const url=new URL(location.href);url.searchParams.set('event',id);url.searchParams.set('section','data');history.replaceState(history.state,'',url);}
  const compare=(p:EventPlayer)=>{setComparePlayer(p.id);switchSection('compare');};
  // Until the first live response arrives, `data` is the bundled snapshot: show a loading state, not stale fixtures.
  const pending=resource.loading&&resource.data===firstData;
  const searchBox=<label className="field"><Search size={16}/><input type="search" value={query} maxLength={40} onChange={e=>setQuery(e.target.value)} placeholder={t('Find a team','搜索战队')} aria-label={t('Search','搜索')}/>{query&&<button type="button" aria-label={t('Clear search','清空搜索')} onClick={()=>setQuery('')}><X size={14}/></button>}</label>;
  const teams=[...new Set(feed.details.players.map(p=>p.team))];
  const teamLogos=new Map(feed.details.matches.flatMap(m=>m.teams).filter(team=>team.logo).map(team=>[team.name.toLowerCase(),team.logo!] as [string,string]));
  return <div className="shell sec-events"><SiteHeader activeHref="/matches" onRefresh={resource.refresh} refreshing={resource.loading} refreshLabel={t('Refresh events','刷新赛事')}/><main className="page">
    <div className="head">
      <div className="ev-head">{pending?<span className="ev-logo"><Trophy size={24}/></span>:<EventLogo key={event.id} event={event}/>}<div className="head-title"><h1>{pending?t('Events','赛事'):event.name}</h1>
        {!pending&&<dl className="ev-facts"><div><dt>{t('Dates','日期')}</dt><dd>{date(event.startsAt)} – {date(event.endsAt)}</dd></div>{event.location&&<div><dt>{t('Venue','地点')}</dt><dd>{event.location}</dd></div>}{event.teams!=null&&<div><dt>{t('Teams','战队')}</dt><dd className="num">{event.teams}</dd></div>}{prizeLabel&&<div><dt>{t('Prize','奖金')}</dt><dd className="num">{prizeLabel}</dd></div>}</dl>}
      </div></div>
      <div className="head-actions"><EventChooser events={events} value={eventId} onSelect={chooseEvent}/><button type="button" className="btn tint-gold vrs-btn" aria-haspopup="dialog" onClick={()=>setValveOpen(true)}><Trophy size={16}/>{t('Valve ranking','Valve 排名')}</button></div>
    </div>
    <div className="layout">
      <div className="stack">
        <section className="panel primary" role="region" id="pro-data" aria-labelledby="pro-data-title">
          <div className="panel-head"><h2 id="pro-data-title">{t('Fixtures & results','赛程与赛果')}</h2><span className="link" role="status"><i className={`dot ${resource.error||feed.details.saved?'is-saved':''}`}/>{resource.loading?t('Updating','更新中'):resource.error||feed.details.saved?t('Saved','历史记录'):event.provider||'HLTV'} {date(feed.details.observedAt,true)}</span></div>
          {resource.error&&<Notice retry={resource.refresh}>{t('Update failed. Showing saved matches.','更新失败，显示历史记录。')}</Notice>}
          {pending?<Notice loading>{t('Loading fixtures','读取赛程')}</Notice>:<EventMatchStream key={eventId} details={feed.details} query={query} search={searchBox}/>}
          {teams.length>0&&<details className="fold"><summary>{t('Rosters','参赛阵容')}<small>{teams.length}</small><ChevronDown size={14}/></summary><div className="fold-body rosters">{teams.map(team=><div key={team}><strong>{team}</strong>{feed.details.players.filter(p=>p.team===team).map(p=>p.name).join('、')}</div>)}</div></details>}
        </section>
        {(hasPerformance||canCompare)&&<div className="toolbar">{hasPerformance&&<button type="button" className="btn tint-gold" aria-haspopup="dialog" onClick={()=>switchSection('rankings')}><BarChart3 size={16}/>{t('Player stats','选手数据')}</button>}{canCompare&&<button type="button" className="btn tint-blue" aria-haspopup="dialog" onClick={()=>switchSection('compare')}><ArrowDownUp size={16}/>{t('Compare','对比')}</button>}</div>}
      </div>
      <aside className="rail"><ValveStandings compact onOpen={()=>setValveOpen(true)} logos={teamLogos}/></aside>
    </div>
    <p className="foot"><span>{event.provider||'HLTV'}</span><a href={event.sourceUrl} target="_blank" rel="noreferrer">{t('Event page','赛事页面')}<ArrowUpRight size={12}/></a>{feed.details.statsObservedAt&&<span>Ensigame {date(feed.details.statsObservedAt,true)}</span>}{event.statsUrl&&<a href={event.statsUrl} target="_blank" rel="noreferrer">Ensigame<ArrowUpRight size={12}/></a>}</p>
    <Modal open={valveOpen} onClose={()=>setValveOpen(false)} title={t('Valve ranking','Valve 战队排名')} id="valve-title" className="dialog-sm">{valveOpen&&<ValveStandings/>}</Modal>
    <Modal open={activeSection!=='data'} onClose={()=>switchSection('data')} title={activeSection==='compare'?t('Compare players','选手对比'):t('Player stats','选手数据')} id="event-tool-title">{activeSection==='rankings'&&<PlayerLedger key={eventId} details={feed.details} query="" onCompare={compare}/>} {activeSection==='compare'&&<PlayerComparison key={`${eventId}-${comparePlayer||''}`} domain="events" details={feed.details} initialPlayerId={comparePlayer}/>}</Modal>
  </main></div>;
}
