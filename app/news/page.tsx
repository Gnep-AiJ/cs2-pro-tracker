import NewsWorkspace from "../components/NewsWorkspace";
import LanguageProvider from "../components/LanguageProvider";
import { pageLanguage } from "../lib/page-language";

export default async function NewsPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams;
  return <LanguageProvider initial={pageLanguage(lang)}><NewsWorkspace /></LanguageProvider>;
}
