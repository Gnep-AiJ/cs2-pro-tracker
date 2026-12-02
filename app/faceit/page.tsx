import FaceitWorkspace from "../components/FaceitWorkspace";
import LanguageProvider from "../components/LanguageProvider";
import { pageLanguage } from "../lib/page-language";

export default async function FaceitPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams;
  return <LanguageProvider initial={pageLanguage(lang)}><FaceitWorkspace /></LanguageProvider>;
}
