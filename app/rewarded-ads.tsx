'use client';
import {useEffect,useState} from 'react';

type AdEvent={slot:unknown;makeRewardedVisible?:()=>void};
type AdSlot=unknown;
type GoogleTag={cmd:{push:(callback:()=>void)=>void};enums:{OutOfPageFormat:{REWARDED:unknown}};defineOutOfPageSlot:(path:string,format:unknown)=>{addService:(service:unknown)=>AdSlot}|null;pubads:()=>{addEventListener:(name:string,listener:(event:AdEvent)=>void)=>void;removeEventListener:(name:string,listener:(event:AdEvent)=>void)=>void};enableServices:()=>void;display:(slot:AdSlot)=>void;destroySlots:(slots:AdSlot[])=>void};
declare global{interface Window{googletag?:GoogleTag}}

export function RewardedAds({onGranted}:{onGranted:()=>void}){
 const [unit,setUnit]=useState<string|null>(null),[loading,setLoading]=useState(true),[status,setStatus]=useState('');
 const [running,setRunning]=useState(false);
 useEffect(()=>{let live=true;fetch('/api/ads/config').then(r=>r.json() as Promise<{unit?:string|null}>).then(data=>{if(live)setUnit(typeof data.unit==='string'?data.unit:null);}).catch(()=>{if(live)setStatus('Ad setup could not be checked.');}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[]);
 async function watch(){
  if(!unit||running)return;
  setRunning(true);setStatus('Loading an ad…');
  try{
   if(!window.googletag){window.googletag={cmd:[]} as unknown as GoogleTag;}
   if(!document.querySelector('script[data-gpt-rewarded]')){
    const script=document.createElement('script');script.src='https://securepubads.g.doubleclick.net/tag/js/gpt.js';script.async=true;script.dataset.gptRewarded='true';script.onerror=()=>{setStatus('The ad service could not load. Please try again later.');setRunning(false);script.remove();};document.head.appendChild(script);
   }
   const g=window.googletag;
   g!.cmd.push(()=>{
    const slot=g!.defineOutOfPageSlot(unit,g!.enums.OutOfPageFormat.REWARDED)?.addService(g!.pubads());
    if(!slot){setStatus('Rewarded ads are unavailable on this device.');setRunning(false);return;}
    let granted=false;
    const ads=g!.pubads();
    const clean=()=>{ads.removeEventListener('rewardedSlotReady',ready);ads.removeEventListener('rewardedSlotGranted',grant);ads.removeEventListener('rewardedSlotClosed',close);g!.destroySlots([slot]);setRunning(false);};
    const ready=(event:AdEvent)=>{if(event.slot!==slot)return;setStatus('Ad is ready. Opening…');event.makeRewardedVisible?.();};
    const grant=(event:AdEvent)=>{if(event.slot!==slot||granted)return;granted=true;onGranted();setStatus('Ad completed. Today’s ad activity updated on this device.');};
    const close=(event:AdEvent)=>{if(event.slot!==slot)return;if(!granted)setStatus('Ad closed before completion.');clean();};
    ads.addEventListener('rewardedSlotReady',ready);ads.addEventListener('rewardedSlotGranted',grant);ads.addEventListener('rewardedSlotClosed',close);
    g!.enableServices();g!.display(slot);
    window.setTimeout(()=>{if(!granted){setStatus('No ad was available. Please try again later.');clean();}},20000);
   });
  }catch{setStatus('The ad could not load. Please try again later.');setRunning(false);}
 }
 return <><p className="hint">Choose to watch an ad. A completed ad advances today’s activity on this device. It does not add Coins, XP, or an Event Pass.</p>{unit?<button className="gold full" disabled={running} onClick={watch}>{running?'Opening ad…':'Watch an ad'}</button>:<p className="hint">{loading?'Checking ad setup…':'Ads are unavailable until a rewarded web ad unit is connected.'}</p>}{status&&<p className="reward-status" role="status">{status}</p>}</>;
}
