"use client";
import { useState } from 'react';
import Image from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import { useLanguage } from './LanguageProvider';

export default function CreatorContact() {
  const { t } = useLanguage();
  const [mode, setMode] = useState<'contact' | 'support'>('contact');
  const [failed, setFailed] = useState(false), [attempt, setAttempt] = useState(0);
  const support = mode === 'support';
  const src = support ? '/wechat-support-qr.png' : '/wechat-community-qr-v1.png';
  return <>
    <div className="seg" role="group" aria-label={t('Contact or support', '联系与打赏')}>
      <button type="button" aria-pressed={!support} onClick={() => { setMode('contact'); setFailed(false); }}>{t('Contact', '联系我')}</button>
      <button type="button" aria-pressed={support} onClick={() => { setMode('support'); setFailed(false); }}>{t('Support', '打赏')}</button>
    </div>
    <div className="contact">
      <div className="contact-copy">
        <h3>{support ? t('WeChat support', '微信打赏') : t('WeChat', '微信联系')}</h3>
        <p>{support ? t('Helps keep the site running.', '用于网站维护。') : t('Bug reports and suggestions. Note “CS2 社区”.', '问题反馈、功能建议，添加时备注「CS2 社区」')}</p>
        <a className="link" href={src} target="_blank" rel="noreferrer">{t('Original image', '查看原图')}<ArrowUpRight size={13} /></a>
      </div>
      <div className="contact-qr">
        <Image key={`${mode}-${attempt}`} src={src} alt={support ? t('WeChat payment QR code for supporting the creator', '项目发起人的微信打赏收款码') : t('Creator’s WeChat contact QR code', '项目发起人的微信联系二维码')} width={support ? 431 : 679} height={support ? 424 : 655} loading="eager" unoptimized onError={() => setFailed(true)} onLoad={() => setFailed(false)} />
        {failed ? <button type="button" className="btn" onClick={() => { setFailed(false); setAttempt(n => n + 1); }}>{t('Reload QR code', '重新加载二维码')}</button> : <span>{t('Scan or long press in WeChat', '微信扫码或长按识别')}</span>}
      </div>
    </div>
  </>;
}
