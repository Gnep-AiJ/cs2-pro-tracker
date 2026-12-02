import CommunityPage from "../components/CommunityPage";
import LanguageProvider from "../components/LanguageProvider";
import { pageLanguage } from "../lib/page-language";

export default async function Community({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams;
  return <LanguageProvider initial={pageLanguage(lang)}><CommunityPage /></LanguageProvider>;
}
