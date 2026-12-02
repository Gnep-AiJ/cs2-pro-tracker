import MatchDetail from "../../../../components/CompactMatchDetail";
import LanguageProvider from "../../../../components/LanguageProvider";
import { pageLanguage } from "../../../../lib/page-language";

export default async function MatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ nickname: string; matchId: string }>;
  searchParams: Promise<{ playerId?: string; lang?: string }>;
}) {
  const [{ nickname, matchId }, query] = await Promise.all([params, searchParams]);
  return <LanguageProvider initial={pageLanguage(query.lang)}><MatchDetail
    nickname={decodeURIComponent(nickname)}
    matchId={decodeURIComponent(matchId)}
    playerId={query.playerId || ""}
  /></LanguageProvider>;
}
