"use client";
import {useState} from 'react';
import Image from 'next/image';
import {ChevronDown,Newspaper} from 'lucide-react';
import SiteHeader from './SiteHeader';
import {useLanguage} from './LanguageProvider';
import {Notice,useResource,useDate} from './TrackerWorkspace';
type Item={id:string;title:string;originalTitle?:string;description:string;publishedAt:string|null;source:string;sourceUrl?:string;url?:string;image:string|null;category:string};
type Feed={items:Item[];updatedAt:string;warning?:string};
const SOURCES=['HLTV','Valve'];

export default function NewsWorkspace(){
 const {t,language}=useLanguage(),date=useDate(),resource=useResource<Feed>('/api/news');
 const [source,setSource]=useState('all'),[limit,setLimit]=useState(15),[broken,setBroken]=useState<Set<string>>(()=>new Set());
 const hasImage=(item:Item)=>!!item.image&&!broken.has(item.id);
 const drop=(id:string)=>setBroken(previous=>new Set(previous).add(id));
 const items=(resource.data?.items||[]).filter(item=>SOURCES.includes(item.source));
 const rows=items.filter(item=>source==='all'||item.source===source).sort((a,b)=>(b.publishedAt||'').localeCompare(a.publishedAt||''));
 const lead=rows.find(hasImage)||rows[0],rest=rows.filter(item=>item!==lead);
 const title=(item:Item)=>language==='en'&&item.originalTitle?item.originalTitle:item.title;
 const summary=(item:Item)=>(item.description||'').replace(/^(?:中文|英文|原文)摘要：/,'');
 const href=(item:Item)=>item.sourceUrl||item.url;
 const tag=(item:Item)=><span className="src"><b className={item.source==='Valve'?'valve':''}>{item.source==='Valve'?t('Valve update','Valve 官方'):'HLTV'}</b><time>{date(item.publishedAt,true)}</time></span>;
 return <div className="shell sec-news"><SiteHeader activeHref="/news" onRefresh={resource.refresh} refreshing={resource.loading} refreshLabel={t('Refresh news','刷新动态')}/><main className="page">
  <div className="head"><div className="head-title"><h1>{t('News','动态')}</h1><div className="head-meta"><span>{t('HLTV and official Valve announcements','HLTV 与 Valve 官方公告')}</span></div></div>
   <div className="seg" role="group" aria-label={t('News source','动态来源')}>{['all',...SOURCES].map(value=><button type="button" key={value} aria-pressed={source===value} onClick={()=>{setSource(value);setLimit(15);}}>{value==='all'?t('All','全部'):value}<small>{value==='all'?items.length:items.filter(item=>item.source===value).length}</small></button>)}</div></div>
  {resource.loading&&!items.length?<div className="panel"><Notice loading>{t('Loading news','读取动态')}</Notice></div>
  :resource.error&&!items.length?<div className="panel"><Notice retry={resource.refresh}>{t('News unavailable','动态读取失败')}</Notice></div>
  :!rows.length?<div className="panel empty"><Newspaper size={22}/>{t('No recent articles.','暂无近期动态。')}</div>
  :<div className="stack">
    {lead&&<article className={`panel news-lead ${hasImage(lead)?'':'no-img'}`}>{hasImage(lead)&&<Image src={lead.image!} width={720} height={405} alt="" unoptimized referrerPolicy="no-referrer" onError={()=>drop(lead.id)}/>}<div className="news-lead-body">{tag(lead)}<h2><a href={href(lead)} target="_blank" rel="noreferrer">{title(lead)}</a></h2>{summary(lead)&&<p>{summary(lead)}</p>}</div></article>}
    {!!rest.length&&<section className="panel news-list" aria-label={t('More news','更多动态')}>{rest.slice(0,limit).map(item=><a key={item.id} className={`news-item ${hasImage(item)?'':'no-img'}`} href={href(item)} target="_blank" rel="noreferrer"><div><h3>{title(item)}</h3>{tag(item)}</div>{hasImage(item)&&<Image src={item.image!} width={240} height={136} alt="" unoptimized referrerPolicy="no-referrer" onError={()=>drop(item.id)}/>}</a>)}
     {rest.length>limit&&<button type="button" className="more" onClick={()=>setLimit(n=>n+15)}>{t('Show more','加载更多')}<ChevronDown size={15}/></button>}</section>}
  </div>}
  {resource.data&&<p className="foot"><span>{t('Updated','更新于')} {date(resource.data.updatedAt,true)}</span>{language==='zh'&&<span>英文内容为机器翻译，点开查看原文</span>}</p>}
 </main></div>;
}
