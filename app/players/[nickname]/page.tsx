import PlayerDetail from "../../components/CompactPlayerDetail";
import LanguageProvider from "../../components/LanguageProvider";
import { pageLanguage } from "../../lib/page-language";

export default async function PlayerPage({ params,searchParams }: { params: Promise<{ nickname: string }>;searchParams:Promise<{playerId?:string;lang?:string}> }) {
  const { nickname } = await params;
  const {playerId,lang}=await searchParams;
  return <LanguageProvider initial={pageLanguage(lang)}><PlayerDetail nickname={nickname} playerId={playerId}/></LanguageProvider>;
}
