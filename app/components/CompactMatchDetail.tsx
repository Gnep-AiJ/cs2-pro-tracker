"use client";
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import SiteHeader from './SiteHeader';
import MatchScoreboard from './MatchScoreboard';
import { useLanguage } from './LanguageProvider';
export default function CompactMatchDetail({ nickname, matchId, playerId }: { nickname: string; matchId: string; playerId: string }) {
  const { language, t } = useLanguage();
  return <div className="shell sec-faceit"><SiteHeader activeHref="/faceit" status="FACEIT" /><main className="page">
    <Link className="back" href={`/players/${encodeURIComponent(nickname)}?lang=${language}&playerId=${encodeURIComponent(playerId)}`}><ArrowLeft size={14}/>{nickname}</Link>
    <div className="head"><div className="head-title"><h1>{t('Match details', '对局详情')}</h1></div></div>
    <div className="panel"><div className="dialog-body">
    <MatchScoreboard matchId={matchId} playerId={playerId}/>
    </div></div>
  </main></div>;
}
