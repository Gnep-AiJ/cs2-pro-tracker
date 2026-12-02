import EventsWorkspace from "../components/EventsWorkspace";
import LanguageProvider from "../components/LanguageProvider";
import { pageLanguage } from "../lib/page-language";

export default async function MatchesPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams;
  return <LanguageProvider initial={pageLanguage(lang)}><EventsWorkspace /></LanguageProvider>;
}
