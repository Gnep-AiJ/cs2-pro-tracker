"use client";
import {useRef,useState} from 'react';
import Image from 'next/image';
import {ArrowUpRight,Check,ChevronDown,Search,Trophy,X} from 'lucide-react';
import {useLanguage} from './LanguageProvider';
import {useDate} from './TrackerWorkspace';
import {fuzzyScore,type BigEvent} from '../lib/pro-events';
import snapshot from '../data/pro-events-snapshot.json';

export default function EventChooser({events,value,onSelect}:{events:BigEvent[];value:string;onSelect:(id:string)=>void}) {
  const {t}=useLanguage(),date=useDate();
  const dialog=useRef<HTMLDialogElement>(null),search=useRef<HTMLInputElement>(null);
  const [query,setQuery]=useState('');
  const [calendar,setCalendar]=useState(false);
  const rows=(calendar?snapshot.events:events).filter(event=>!query||fuzzyScore(query,[event.name,event.location||''])>0);
  const [now,setNow]=useState(0);
  const groups=[{key:'running',label:t('Ongoing','进行中'),rows:rows.filter(e=>Date.parse(e.startsAt)<=now&&Date.parse(e.endsAt)>=now)},{key:'upcoming',label:t('Upcoming','即将开始'),rows:rows.filter(e=>Date.parse(e.startsAt)>now)},{key:'past',label:t('Finished','已结束'),rows:rows.filter(e=>Date.parse(e.endsAt)<now).sort((a,b)=>b.endsAt.localeCompare(a.endsAt))}];
  function open(){setNow(Date.now());setQuery('');dialog.current?.showModal();search.current?.focus();}
  function choose(id:string){onSelect(id);dialog.current?.close();}
  const [broken,setBroken]=useState<Set<string>>(()=>new Set());
  return <>
    <button type="button" className="btn btn-accent" onClick={open} aria-haspopup="dialog"><Trophy size={16}/>{t('Change event','切换赛事')}<ChevronDown size={14}/></button>
    <dialog ref={dialog} className="dialog dialog-sm" aria-labelledby="event-picker-title" onClick={event=>{if(event.target===event.currentTarget)dialog.current?.close();}}>
      <div className="dialog-head"><h2 id="event-picker-title">{t('Events','赛事')}</h2><form method="dialog"><button type="submit" className="icon-btn" aria-label={t('Close event selection','关闭赛事选择')}><X size={18}/></button></form></div>
      <div className="dialog-body">
        <div className="seg" role="group" aria-label={t('Event directory','赛事目录')}><button type="button" aria-pressed={!calendar} onClick={()=>{setCalendar(false);setQuery('');}}>{t('Fixtures','赛程赛果')}</button><button type="button" aria-pressed={calendar} onClick={()=>{setCalendar(true);setQuery('');}}>{t('HLTV calendar','HLTV 日历')}</button></div>
        <label className="field"><Search size={16}/><input ref={search} type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder={t('Event or city','赛事或城市')} aria-label={t('Search events','搜索赛事')} maxLength={60}/></label>
        <div className="picker-list">{groups.filter(group=>group.rows.length).map(group=><section className="picker-group" key={group.key}><h3>{group.label}<small>{group.rows.length}</small></h3>{group.rows.map(event=>{const content=<>{event.logo&&!broken.has(event.logo)?<Image src={event.logo} alt="" width={36} height={36} unoptimized referrerPolicy="no-referrer" onError={()=>setBroken(previous=>new Set(previous).add(event.logo!))}/>:<span className="ph"><Trophy size={20}/></span>}<span><strong>{event.name}</strong><small>{date(event.startsAt)} – {date(event.endsAt)}{event.location?`  ${event.location}`:''}</small></span>{calendar?<ArrowUpRight size={15}/>:value===event.id?<Check size={17}/>:<span/>}</>;return calendar?<a key={event.id} className="pick" href={event.sourceUrl} target="_blank" rel="noreferrer">{content}</a>:<button type="button" key={event.id} className="pick" aria-pressed={value===event.id} onClick={()=>choose(event.id)}>{content}</button>;})}</section>)}{!rows.length&&<p className="empty">{t('No event found.','未找到赛事。')}</p>}</div>
        {calendar&&<p className="foot flush"><span>HLTV</span><span>{t('Saved','存档')} {date(snapshot.observedAt)}</span></p>}
      </div>
    </dialog>
  </>;
}
