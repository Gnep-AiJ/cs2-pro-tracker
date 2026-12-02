"use client";
import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { ArrowDownUp, ArrowUpRight, ChevronDown, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { LevelRing, Radar } from './Viz';
import PlayerSearch,{type PlayerCandidate} from './PlayerSearch';
import {useLanguage} from './LanguageProvider';
import {trackedPlayers} from '../data/tracked-players';
import {summarizeLab} from '../lib/pro-lab';
import {comparisonWinner} from '../lib/ranking-view';
import {eventMetric} from '../lib/player-boards';
import type {PlayerProfile} from '../lib/tracker-types';
import type {EventDetails,EventPlayer} from '../lib/pro-events';
const fmt=(n:number|null|undefined,digits=2)=>n==null||!Number.isFinite(n)?'—':Number(n.toFixed(digits)).toLocaleString();
export function eventCandidate(p:EventPlayer):PlayerCandidate{return {id:p.id,name:p.name,lookup:p.id,team:p.team,avatar:p.avatar,maps:p.maps,verified:true};}
type ComparisonRow={label:string;values:Array<number|null|undefined>;digits?:number;suffix?:string;counts?:number[];secondary?:boolean;direction?:'higher'|'lower'|'neutral'};
export function comparableRows(rows:ComparisonRow[]) {return rows.filter(row=>row.values.length===2&&row.values.every(value=>value!=null&&Number.isFinite(value)));}
export default function PlayerComparison({domain='faceit',details,initialPlayerId}:{domain?:'events'|'faceit';details?:EventDetails;initialPlayerId?:string|null}) {
  const {language,t}=useLanguage();
  const source=details?.players.filter(p=>p.maps!=null) || [];
  const faceit=useMemo(()=>trackedPlayers.filter(p=>p.faceitPlayerId).slice(0,2).map(p=>({id:p.faceitPlayerId!,name:p.display,lookup:p.lookup,team:p.team,avatar:null,maps:null,verified:true})),[]);
  const initial=details?.players.find(p=>p.id===initialPlayerId);
  const defaults=source.length>=2?source:(details?.players || []);
  const initialRows=initial?[initial,defaults.find(p=>p.id!==initial.id)].filter((p):p is EventPlayer=>!!p):defaults.slice(0,2);
  const [selected,setSelected]=useState<Array<PlayerCandidate|null>>(domain==='events'?initialRows.map(eventCandidate):faceit);
  const [profiles,setProfiles]=useState<PlayerProfile[]>([]),[loading,setLoading]=useState(false),[error,setError]=useState(false),[limit,setLimit]=useState(10),[map,setMap]=useState('all'),[loadedIds,setLoadedIds]=useState<string[]>([]);
  useEffect(()=>{if(domain!=='faceit')return;const p=new URL(location.href).searchParams.get('player');const entry=trackedPlayers.find(x=>x.lookup.toLowerCase()===p?.toLowerCase());if(!entry?.faceitPlayerId)return;const candidate={id:entry.faceitPlayerId,name:entry.display,lookup:entry.lookup,team:entry.team,avatar:null,maps:null,verified:true};const timer=setTimeout(()=>setSelected([candidate,faceit.find(x=>x.id!==candidate.id) || null]),0);return()=>clearTimeout(timer);},[domain,faceit]);
  const valid=selected.length===2&&selected.every(Boolean)&&selected[0]?.id!==selected[1]?.id;
  async function compare(){
    if(!valid)return;setLoading(true);setError(false);const ids=selected.map(p=>p!.id);
    try{const players=await Promise.all(selected.map(async p=>{const r=await fetch('/api/players/'+encodeURIComponent(p!.lookup)+'?playerId='+encodeURIComponent(p!.id));if(!r.ok)throw new Error('unavailable');return (await r.json() as {player:PlayerProfile}).player;}));setProfiles(players);setLoadedIds(ids);}catch{setError(true);}finally{setLoading(false);}
  }
  // Load as soon as two different players are chosen; no extra click.
  const pairKey=valid?selected.map(p=>p!.id).join('|'):'';
  useEffect(()=>{if(domain!=='faceit'||!pairKey||pairKey===loadedIds.join('|'))return;const timer=setTimeout(()=>{void compare();},0);return()=>clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[pairKey,domain]);
  const current=valid&&profiles.length===2&&selected.every((p,i)=>p?.id===loadedIds[i]);
  const eventRows=selected.map(p=>details?.players.find(x=>x.id===p?.id));
  const maps=[...new Set(profiles.flatMap(p=>p.recentMatches.flatMap(m=>m.map?[m.map]:[])))].sort();
  const activeMap=map==='all'||maps.includes(map)?map:'all';
  const samples=current?profiles.map(p=>summarizeLab(p.recentMatches,limit,activeMap)):[];
  const rows=comparableRows(domain==='events'?[
    {label:'HLTV Rating 3.0',values:eventRows.map(p=>p?.rating),counts:eventRows.map(p=>p?.ratingMaps||0)},
    {label:t('Maps','图数'),values:eventRows.map(p=>p?.maps),digits:0,direction:'neutral' as const},
    {label:'K/D',values:eventRows.map(p=>p?eventMetric(p,'kd'):null)},
    {label:'ADR',values:eventRows.map(p=>p?.adr),digits:1},
    {label:'KAST',values:eventRows.map(p=>p?.kast),digits:1,suffix:'%'},
    {label:'ENSI /10',values:eventRows.map(p=>p?.providerScore)},
    {label:t('Kills','击杀'),values:eventRows.map(p=>p?.kills),digits:0,direction:'neutral' as const},
    {label:t('Deaths','死亡'),values:eventRows.map(p=>p?.deaths),digits:0,direction:'neutral' as const},
  ]:current?[
    {label:t('Win rate','胜率'),values:samples.map(p=>p.winRate.value),counts:samples.map(p=>p.winRate.n),digits:1,suffix:'%'},
    {label:'K/D',values:samples.map(p=>p.kd.value),counts:samples.map(p=>p.kd.n)},
    {label:'K/R',values:samples.map(p=>p.kr.value),counts:samples.map(p=>p.kr.n)},
    {label:'ADR',values:samples.map(p=>p.adr.value),counts:samples.map(p=>p.adr.n),digits:1},
    {label:'HS%',values:samples.map(p=>p.headshots.value),counts:samples.map(p=>p.headshots.n),digits:1,suffix:'%'},
    {label:'FACEIT Rating',values:samples.map(p=>p.rating.value),counts:samples.map(p=>p.rating.n)},
    {label:'Round Swing',values:samples.map(p=>p.swing.value),counts:samples.map(p=>p.swing.n),suffix:'%'},
    {label:t('Entry success','破点成功率'),values:samples.map(p=>p.entrySuccess.value),counts:samples.map(p=>p.entrySuccess.n),digits:1,suffix:'%',secondary:true},
    {label:t('Clutch success','残局成功率'),values:samples.map(p=>p.clutchSuccess.value),counts:samples.map(p=>p.clutchSuccess.n),digits:1,suffix:'%',secondary:true},
    {label:t('Utility ADR','道具 ADR'),values:samples.map(p=>p.utilityAdr.value),counts:samples.map(p=>p.utilityAdr.n),digits:1,secondary:true},
    {label:t('Enemies flashed','致盲敌人'),values:samples.map(p=>p.enemiesFlashed.value),counts:samples.map(p=>p.enemiesFlashed.n),digits:1,secondary:true},
  ]:[]);
  function renderTable(tableRows:ComparisonRow[]) {
    if(!tableRows.length)return null;
    return <table className="tug"><tbody>{tableRows.map(row=>{const winner=comparisonWinner(row.values,row.direction,row.digits??2);const top=Math.max(0.0001,...row.values.map(v=>Math.abs(v!)));const cell=(i:number)=>{const value=row.values[i];const baseline=domain==='events'?eventRows[i]?.maps:samples[i]?.matches;return <td key={i} className={`tug-${i?'r':'l'} ${winner===i?'is-lead':''}`}><strong>{fmt(value,row.digits??2)}{row.suffix}</strong>{row.counts&&row.counts[i]!==baseline&&<small>{row.counts[i]} {domain==='events'?t('maps','图'):t('matches','场')}</small>}<span className="tug-bar" aria-hidden="true"><i style={{width:Math.min(100,Math.abs(value!)/top*100)+'%'}}/></span></td>;};return <tr key={row.label}>{cell(0)}<th>{row.label}</th>{cell(1)}</tr>;})}</tbody></table>;
  }
  function radar() {
    const usable=rows.filter(row=>!row.secondary&&row.direction!=='neutral'&&row.values.every(v=>v!=null));
    return <Radar axes={usable.slice(0,6).map(row=>({label:row.label,a:row.values[0]!,b:row.values[1]!,max:Math.max(...row.values.map(v=>Math.abs(v!)))||1}))}/>;
  }
  const picker=(i:number)=><PlayerSearch domain={domain} eventId={details?.id} label={t('Player','选手')+' '+(i+1)} selected={selected[i] || null} onSelect={p=>setSelected(previous=>[i===0?p:previous[0] || null,i===1?p:previous[1] || null])}/>;
  const side=(i:number)=>{const p=selected[i],profile=domain==='faceit'&&current?profiles[i]:null,avatar=profile?profile.avatar:p?.avatar;const form=profile?profile.recentMatches.slice(0,limit):[];const wins=form.filter(m=>m.result==='W').length;return <div className={`cmp-side ${i?'is-b':'is-a'}`}>
    {avatar?<Image src={avatar} width={88} height={88} alt="" className="ava ava-xl" unoptimized/>:<span className="ava ava-xl ava-mono">{p?.name.slice(0,1)||'?'}</span>}
    <div className="cmp-id"><strong>{p?.name || t('Choose player','选择选手')}</strong><small>{p?.team || (domain==='faceit'?'FACEIT':'')}</small>
      {domain==='events'?(eventRows[i]?.maps??p?.maps)!=null&&<b>{eventRows[i]?.maps??p?.maps} {t('maps','图')}</b>:profile?.elo!=null&&<b className="cmp-elo"><LevelRing level={profile.level} size={24}/>{fmt(profile.elo,0)}<em>ELO</em></b>}
      {form.length>0&&<span className="cmp-form" aria-label={t('Recent results','近期胜负')}>{form.map(m=><i key={m.id} className={m.result==='W'?'win':m.result==='L'?'loss':''}/>)}<small>{wins}-{form.length-wins}</small></span>}
    </div></div>;};
  const moreRows=rows.filter(row=>row.secondary);
  return <>
    <div className="cmp-pick">{picker(0)}<button className="icon-btn swap" type="button" aria-label={t('Swap players','交换选手')} onClick={()=>setSelected(([a,b])=>[b,a])}><ArrowDownUp size={16}/></button>{picker(1)}</div>
    {domain==='faceit'&&<div className="toolbar"><select aria-label={t('Recent matches','近期场次')} value={limit} onChange={e=>setLimit(Number(e.target.value))}>{[5,10,20].map(n=><option key={n} value={n}>{t('Last','最近')} {n} {t('matches','场')}</option>)}</select>{!!maps.length&&<select aria-label={t('Map','地图')} value={activeMap} onChange={e=>setMap(e.target.value)}><option value="all">{t('All maps','全部地图')}</option>{maps.map(m=><option key={m}>{m}</option>)}</select>}{loading&&<span className="link"><RefreshCw size={13} className="spin"/>{t('Loading','读取中')}</span>}</div>}
    {!valid&&<p className="ps-ctx" role="status">{t('Choose two different players','请选择两名不同选手')}</p>}
    {error&&<p className="ps-ctx" role="status">{t('Could not load players. Try again.','读取失败，请重试。')}</p>}
    <div className={`cmp-head ${loading?'is-loading':''}`}>{side(0)}<span className="cmp-vs">VS</span>{side(1)}</div>
    {(domain==='events'||current)&&rows.length>0&&<div className="cmp-body"><div className="cmp-radar">{radar()}</div>{renderTable(rows.filter(row=>!row.secondary))}</div>}
    {!!moreRows.length&&<details className="fold"><summary>{t('More stats','更多数据')}<ChevronDown size={14}/></summary><div className="fold-body">{renderTable(moreRows)}</div></details>}
    {valid&&(domain==='events'||current)&&!rows.length&&<p className="ps-ctx">{t('No shared data to compare','暂无可对比数据')}</p>}
    {domain==='events'?details?.statsObservedAt&&<p className="foot"><span>{details.statsObservedAt.slice(0,10)}</span>{details.statsUrl&&<a href={details.statsUrl} target="_blank" rel="noreferrer">Ensigame <ArrowUpRight size={12}/></a>}</p>:current&&<p className="foot">{samples.map((sample,i)=><span key={i}>{profiles[i].nickname} {sample.matches} {t('matches','场')}</span>)}{profiles.map(p=><Link key={p.id} href={'/players/'+encodeURIComponent(p.faceitNickname)+'?lang='+language+'&playerId='+encodeURIComponent(p.id)}>{p.nickname} {t('profile','档案')} <ArrowUpRight size={12}/></Link>)}</p>}
  </>;
}
