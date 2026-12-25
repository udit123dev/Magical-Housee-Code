'use client';
import Image from 'next/image';
import {followLinks} from './follow-links';
import {TelegramLink} from './about/telegram-link';

export function FollowShortcut({onOpen}:{onOpen:()=>void}){
 return <button type="button" className="home-follow" aria-label="Follow Magical Housee" onClick={onOpen}>
  <span className="follow-character-stage" aria-hidden="true">
   <span className="follow-character-shadow"/>
   <span className="follow-character follow-host-sprite" />
  </span>
  <span className="follow-shortcut-label">FOLLOW US</span>
 </button>;
}

export function FollowPanel(){
 return <div className="follow-panel">
  <p className="eyebrow">JOIN THE COMMUNITY</p>
  <h2>Follow Magical Housee</h2>
  <p>Stay connected for game updates and upcoming events.</p>
  <div className="follow-panel-grid">
   {followLinks.map(link=><div className="follow-social-item" key={link.icon}>
    {link.icon==='telegram'?<TelegramLink url={link.href}/>:<a href={link.href} aria-label={link.label} title={link.label} target={link.icon==='mail'?undefined:'_blank'} rel="noopener noreferrer"><Image unoptimized src={'/follow-'+link.icon+'.jpg'} width="52" height="52" alt=""/></a>}
    <span>{link.icon==='whatsapp'?'WhatsApp':link.icon==='mail'?'Email':link.label}</span>
   </div>)}
  </div>
 </div>;
}
