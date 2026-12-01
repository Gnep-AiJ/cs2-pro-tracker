"use client";
import SiteHeader from './SiteHeader';
import CreatorContact from './CreatorContact';
import { useLanguage } from './LanguageProvider';

export default function CommunityPage() {
  const { t } = useLanguage();
  return <div className="shell sec-contact"><SiteHeader activeHref="/community" /><main className="page community">
    <div className="head"><div className="head-title"><h1>{t('Contact & support', '联系与打赏')}</h1></div></div>
    <section className="panel"><div className="panel-body"><CreatorContact /></div></section>
  </main></div>;
}
