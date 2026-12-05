"use client";
import { Flame, Laugh, MessagesSquare, Tv, Users } from 'lucide-react';
import SiteHeader from './SiteHeader';
import CreatorContact from './CreatorContact';
import { useLanguage } from './LanguageProvider';

const topics = [
  { icon: Users, zh: '开黑', en: 'Squad up', zhNote: '找队友，一起上分', enNote: 'Find teammates and climb' },
  { icon: Tv, zh: '观赛', en: 'Watch', zhNote: '大赛一起看', enNote: 'Big matches, together' },
  { icon: Laugh, zh: '顽梗', en: 'Memes', zhNote: '名场面和梗图', enNote: 'Clips and memes' },
  { icon: Flame, zh: '串子', en: 'Banter', zhNote: '看乐子，别当真', enNote: 'All in good fun' },
  { icon: MessagesSquare, zh: '讨论', en: 'Talk', zhNote: '战术、版本、选手', enNote: 'Tactics, patches, players' },
];

export default function CommunityPage() {
  const { t } = useLanguage();
  return <div className="shell sec-contact"><SiteHeader activeHref="/community" /><main className="page community">
    <section className="cm-hero">
      <h1>{t('Community', '社区')}</h1>
      <p>{t('A place for CS2 players. Join the group.', 'CS2 玩家的聚集地，欢迎联系加群。')}</p>
    </section>
    <ul className="cm-topics">{topics.map(({ icon: Icon, zh, en, zhNote, enNote }) => <li key={zh}><Icon size={22} /><strong>{t(en, zh)}</strong><small>{t(enNote, zhNote)}</small></li>)}</ul>
    <section className="panel cm-join" aria-labelledby="cm-join-title"><div className="panel-head"><h2 id="cm-join-title">{t('Join the group', '加入群聊')}</h2></div><div className="panel-body"><CreatorContact /></div></section>
  </main></div>;
}
