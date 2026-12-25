'use client';
import Image from 'next/image';

import {useState} from 'react';

export function TelegramLink({url}:{url:string}){
 const [showFallback,setShowFallback]=useState(false);
 return <>
  <a href={url} aria-label="Open Magical Housee in Telegram" title="Telegram" onClick={event=>{
   if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   if(!/Android|iPhone|iPad|iPod/i.test(navigator.userAgent))return;
   event.preventDefault();
   setShowFallback(true);
   const invite=new URL(url).pathname.slice(2);
   window.location.href='tg://join?invite='+encodeURIComponent(invite);
  }}><Image unoptimized src="/follow-telegram.jpg" width="32" height="32" alt=""/></a>
  {showFallback&&<a href={url}>Open Telegram invite in browser</a>}
 </>;
}
