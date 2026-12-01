"use client";
import Link from "next/link";
import Image from "next/image";
import { ArrowDownUp, ArrowLeft, ArrowUpRight, ChevronDown, RefreshCw, Flag, Globe2 } from "lucide-react";
import { useState } from "react";
import MapBadge from "./MapBadge";
import SiteHeader from "./SiteHeader";
import PerformanceChart from "./PerformanceChart";
import { useLanguage } from "./LanguageProvider";
import { MatchRows, Notice, number, useDate, useResource } from "./TrackerWorkspace";
import type { PlayerProfile } from "../lib/tracker-types";
import {summarizeLab} from '../lib/pro-lab';
import {recentFormChange} from '../lib/profile-archive';

const hasNumber=(value:number|null|undefined):value is number=>value!=null&&Number.isFinite(value);
type ProfileMetric={label:string;value:number|null|undefined;digits?:number;suffix?:string;count?:number};
export default function CompactPlayerDetail({ nickname,playerId }: { nickname: string;playerId?:string }) {
  const { language, t } = useLanguage();
  const resource = useResource<{ player: PlayerProfile; updatedAt?: string }>('/api/players/'+encodeURIComponent(nickname)+(playerId?'?playerId='+encodeURIComponent(playerId):''));
  const player = resource.data?.player;
  const [count, setCount] = useState(10);
  const [windowSize, setWindowSize] = useState(10);
  const date = useDate();
  const matches = (player?.recentMatches || []).slice(0, windowSize);
  const sample=summarizeLab(matches,windowSize);
  const trend=recentFormChange(player?.recentMatches || []);
  const maps = [...new Set(matches.flatMap(match => match.map ? [match.map] : []))].map(map => ({ map, sample: summarizeLab(matches, windowSize, map) }));
  const mainMetrics:ProfileMetric[]=[
    {label:'ELO',value:player?.elo,digits:0},
    {label:t('Region rank','区域排名')+(player?.ranking.region?' · '+player.ranking.region:''),value:player?.ranking.regionPosition,digits:0},
    {label:t('Win rate','胜率'),value:sample.winRate.value,digits:0,suffix:'%'},
    {label:'K/D',value:sample.kd.value,digits:2,count:sample.kd.n},
    {label:'ADR',value:sample.adr.value,count:sample.adr.n},
  ];
  const detailedMetrics:ProfileMetric[]=[
    {label:'K/R',value:sample.kr.value,digits:2,count:sample.kr.n},{label:'HS%',value:sample.headshots.value,suffix:'%',count:sample.headshots.n},
    {label:'FACEIT Rating',value:sample.rating.value,digits:2,count:sample.rating.n},{label:'Round Swing',value:sample.swing.value,digits:2,suffix:'%',count:sample.swing.n},
    {label:t('Entry success','破点成功率'),value:sample.entrySuccess.value,suffix:'%',count:sample.entrySuccess.n},
    {label:t('Clutch success','残局成功率'),value:sample.clutchSuccess.value,suffix:'%',count:sample.clutchSuccess.n},
    {label:t('Utility ADR','道具 ADR'),value:sample.utilityAdr.value,count:sample.utilityAdr.n},
    {label:t('Enemies flashed','致盲敌人'),value:sample.enemiesFlashed.value,count:sample.enemiesFlashed.n},
  ].filter(metric=>hasNumber(metric.value));
  const careerMetrics:ProfileMetric[]=[
    {label:t('Matches','总场次'),value:player?.lifetime.matches,digits:0},{label:t('Win rate','胜率'),value:player?.lifetime.winRate,suffix:'%'},
    {label:t('Average K/D','平均 K/D'),value:player?.lifetime.averageKd,digits:2},{label:'HS%',value:player?.lifetime.averageHeadshots,suffix:'%'},
    {label:'ADR',value:player?.lifetime.adr},{label:t('Longest streak','最长连胜'),value:player?.lifetime.longestWinStreak,digits:0},
  ].filter(metric=>hasNumber(metric.value));
  const chartAvailable=matches.some(match=>['adr','kd','kr','headshots','rating','swing'].some(key=>hasNumber(match[key as keyof typeof match] as number|null|undefined)));
  const mapColumns=[['winRate',t('Win rate','胜率'),0,'%'],['kd','K/D',2,''],['adr','ADR',1,'']] as const;
  const availableMapColumns=mapColumns.filter(([key])=>maps.some(row=>row.sample[key].value!=null));
  const name=player?.nickname || nickname;
  const wins=matches.filter(m=>m.result==='W').length,losses=matches.filter(m=>m.result==='L').length;
  const fold=(title:string,children:React.ReactNode,open=false,count?:number)=><details open={open} className="fold"><summary>{title}{count!=null&&<small>{count}</small>}<ChevronDown size={14}/></summary><div className="fold-body">{children}</div></details>;
  return <div className="shell sec-faceit"><SiteHeader activeHref="/faceit" status="FACEIT" /><main className="page">
    <Link className="back" href={'/faceit?lang='+language}><ArrowLeft size={14} />FACEIT</Link>
    <div className="profile">
      <aside className="panel id-card">
        <div className="id-top">{player?.avatar ? <Image unoptimized width={72} height={72} className="ava ava-xl" src={player.avatar} alt="" referrerPolicy="no-referrer" onError={event => { event.currentTarget.style.display = "none"; }} /> : <span className="ava ava-xl ava-mono" aria-hidden="true">{name.slice(0,2).toUpperCase()}</span>}<div><h1>{name}</h1>{player?.team&&<small>{player.team}</small>}{player?.faceitNickname&&player.faceitNickname!==player.nickname&&<small>FACEIT {player.faceitNickname}</small>}</div></div>
        {hasNumber(player?.elo)&&<div className="id-elo"><strong className="num">{number(player.elo,0)}</strong><span>ELO</span>{player.level!=null&&<span className={'lvl lvl-'+player.level}>{player.level}</span>}</div>}
        {(player?.country||player?.ranking.region||hasNumber(player?.ranking.regionPosition))&&<div className="id-tags">{player?.country&&<span className="tag"><Flag size={12}/>{player.country.toUpperCase()}</span>}{player?.ranking.region&&<span className="tag"><Globe2 size={12}/>{player.ranking.region}</span>}{hasNumber(player?.ranking.regionPosition)&&<span className="tag">{t('Region rank','区域排名')} #{number(player.ranking.regionPosition,0)}</span>}</div>}
        <div className="id-actions"><Link className="btn" href={'/faceit?section=compare&scope=public&player='+encodeURIComponent(nickname)+'&lang='+language}><ArrowDownUp size={14} />{t("Compare", "对比")}</Link>{player?<a className="btn" href={'https://www.faceit.com/'+(language === "zh" ? "zh" : "en")+'/players/'+encodeURIComponent(player.faceitNickname)} target="_blank" rel="noreferrer">FACEIT<ArrowUpRight size={13} /></a>:<span/>}</div>
        {resource.data?.updatedAt&&<p className="foot flush"><span>{t('Updated','更新于')} {date(resource.data.updatedAt,true)}</span></p>}
      </aside>
      <div className="stack">
      {resource.loading ? <div className="panel"><Notice loading>{t("Loading profile", "读取档案")}</Notice></div> : resource.error || !player ? <div className="panel"><Notice retry={resource.refresh}>{t("Profile unavailable", "档案暂不可用")}</Notice></div> : <>
        <section className="panel">
          <div className="panel-head"><h2>{t("Recent form", "近期状态")}</h2><div className="toolbar"><div className="seg" role="group" aria-label={t('Sample size','样本场次')}>{[5, 10, 20].map(size => <button type="button" key={size} aria-pressed={windowSize === size} onClick={() => setWindowSize(size)}>{size} {t("matches", "场")}</button>)}</div><button type="button" className="icon-btn" onClick={resource.refresh} aria-label={t("Refresh", "刷新")}><RefreshCw size={14} /></button></div></div>
          <div className="panel-body"><dl className="kv">{mainMetrics.filter(metric=>metric.label!=='ELO'&&!metric.label.startsWith(t('Region rank','区域排名'))&&hasNumber(metric.value)).map(metric=><div key={metric.label}><dt>{metric.label}{metric.count!=null&&metric.count!==sample.matches&&<small> {metric.count} {t('matches','场')}</small>}</dt><dd>{number(metric.value,metric.digits??1,metric.suffix||'')}</dd></div>)}</dl></div>
          <div className="form-strip"><span className="wl">{wins}{t('W','胜')} {losses}{t('L','负')}</span><div className="form-dots" aria-label={t('Recent results, newest first','近期胜负，左侧为最新')}>{matches.slice(0,10).map(m=><i key={m.id} title={date(m.playedAt)} className={m.result==='W'?'win':m.result==='L'?'loss':''}>{m.result==='W'?t('W','胜'):m.result==='L'?t('L','负'):'—'}</i>)}</div><span>{sample.from&&sample.to?date(sample.from)+' – '+date(sample.to):''}</span></div>
          {fold(t("Match history", "对局记录"),matches.length?<><MatchRows player={player} matches={matches.slice(0,count)} />{count<matches.length&&<button className="more" type="button" onClick={()=>setCount(value=>value+10)}>{t("Show more", "加载更多")}</button>}</>:<Notice>{t('No recent matches','暂无近期对局')}</Notice>,true,matches.length)}
          {chartAvailable&&fold(t("Per match", "逐场表现"),<><PerformanceChart matches={matches}/>{(trend.adr!=null||trend.kr!=null)&&<div className="change"><span>{t('Last 5 vs previous 5','近 5 场对比前 5 场')}</span>{trend.adr!=null&&<b className={trend.adr>=0?'up':'down'}>ADR {trend.adr>=0?'+':''}{trend.adr.toFixed(1)}</b>}{trend.kr!=null&&<b className={trend.kr>=0?'up':'down'}>K/R {trend.kr>=0?'+':''}{trend.kr.toFixed(2)}</b>}</div>}</>)}
          {!!detailedMetrics.length&&fold(t("More stats", "更多数据"),<><dl className="kv">{detailedMetrics.map(metric=><div key={metric.label}><dt>{metric.label}{metric.count!=null&&<small> {metric.count} {t('matches','场')}</small>}</dt><dd>{number(metric.value,metric.digits??1,metric.suffix||'')}</dd></div>)}</dl>{player.archive&&matches.some(match=>match.advancedArchiveFields?.length)&&<p className="foot flush"><span>{t('Saved stats','统计存档')} {date(player.archive.observedAt,true)}</span></p>}</>)}
          {!!maps.length&&fold(t("Maps", "地图"),<div className="table-wrap"><table className="table"><thead><tr><th>{t("Map", "地图")}</th><th>{t("Matches", "场次")}</th>{availableMapColumns.map(([key,label])=><th key={key}>{label}</th>)}</tr></thead><tbody>{maps.map(({ map, sample: stats }) => <tr key={map}><td><MapBadge map={map}/></td><td>{stats.matches}</td>{availableMapColumns.map(([key,,digits,suffix])=><td key={key}>{stats[key].value!=null?number(stats[key].value,digits,suffix):'—'}</td>)}</tr>)}</tbody></table></div>,false,maps.length)}
          {!!careerMetrics.length&&fold(t("Career", "生涯"),<dl className="kv">{careerMetrics.map(metric=><div key={metric.label}><dt>{metric.label}</dt><dd>{number(metric.value,metric.digits??1,metric.suffix||'')}</dd></div>)}</dl>)}
          {!!player.frequentTeammates.length&&fold(t("Frequent teammates", "常见队友"),<dl className="kv">{player.frequentTeammates.map(item => <div key={item.id || item.nickname}><dt>{item.nickname}</dt><dd>{item.matches}<small className="ps-ctx"> {t("matches", "场")} {item.winRate}%</small></dd></div>)}</dl>)}
        </section>
      </>}
      </div>
    </div>
  </main></div>;
}
