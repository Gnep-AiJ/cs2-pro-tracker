"use client";

import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "./LanguageProvider";

export const siteNav = [
  { href: "/faceit", label: "FACEIT", english: "FACEIT" },
  { href: "/matches", label: "赛事", english: "Events" },
  { href: "/news", label: "动态", english: "News" },
  { href: "/community", label: "社区", english: "Community" },
];

export function LogoMark({ size = 30 }: { size?: number }) {
  return <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="8" fill="#dda448" />
    <path d="M8 0H32L0 32V8A8 8 0 0 1 8 0Z" fill="#6e8fcf" />
    <g fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round"><circle cx="16" cy="16" r="7" /><path d="M16 4.5v5M16 22.5v5M4.5 16h5M22.5 16h5" /></g>
    <circle cx="16" cy="16" r="2" fill="#fff" />
  </svg>;
}
export function Logo() {
  return <span className="brand"><LogoMark /><span className="brand-name">CS2<b>PRO</b></span></span>;
}

/** Shared top bar. `status` is kept for API compatibility with older callers. */
export default function SiteHeader({
  activeHref,
  onRefresh,
  refreshing = false,
  refreshLabel = "刷新",
}: {
  activeHref: string;
  status?: string;
  onRefresh?: () => void;
  refreshing?: boolean;
  refreshLabel?: string;
}) {
  const { language, setLanguage, t } = useLanguage();
  const current = activeHref === "/" ? "/faceit" : activeHref;
  return <header className="topbar"><div className="topbar-inner">
    <Link href={`/?lang=${language}`} aria-label={t("Home", "首页")}><Logo /></Link>
    <nav className="nav" aria-label={t("Navigation", "站内导航")}>{siteNav.map(item => <Link aria-current={item.href === current ? "page" : undefined} key={item.href} href={`${item.href}?lang=${language}`}>{t(item.english, item.label)}</Link>)}</nav>
    <div className="topbar-tools">
      <div className="lang" role="group" aria-label={t("Language", "语言")}><button type="button" aria-pressed={language === "zh"} onClick={() => setLanguage("zh")}>中文</button><button type="button" aria-pressed={language === "en"} onClick={() => setLanguage("en")}>EN</button></div>
      {onRefresh ? <button type="button" className="icon-btn" onClick={onRefresh} disabled={refreshing} aria-label={refreshLabel} title={refreshLabel}><RefreshCw size={15} className={refreshing ? "spin" : ""} /></button> : null}
    </div>
  </div></header>;
}
