'use client';

import {useEffect,useRef,useState,type ReactNode} from 'react';
import {CalendarDays,Check,Coins,DoorOpen,Lock,Sparkles,Ticket,Trophy,Zap} from 'lucide-react';
import {calendarPrize} from './engine';

type Challenge={id:string;title:string;target:number;coins:number;passes:number;unlock:string;progress:number;claimed:boolean;milestone:boolean};
type Props={
 todayKey:string;now:number;claimedDates:Record<string,string>;signedIn:boolean;busy:boolean;sound:boolean;
 coins:number;xp:number;challenges:Challenge[];calendar:(onClaim:()=>void)=>ReactNode;children:ReactNode;
 onSignIn:()=>void;onDaily:()=>Promise<boolean>;onChallenge:(id:string)=>Promise<boolean>;
};

export function TasksView({todayKey,now,claimedDates,signedIn,busy,sound,coins,xp,challenges,calendar,children,onSignIn,onDaily,onChallenge}:Props){
 const [reward,setReward]=useState<{kind:'coins'|'xp'|'passes';amount:number;id:number}|null>(null);
 const [pending,setPending]=useState(false);
 const timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const today=new Date(todayKey+'T00:00:00Z');
 const monday=new Date(today);monday.setUTCDate(today.getUTCDate()-(today.getUTCDay()+6)%7);
 const week=Array.from({length:7},(_,i)=>{
  const date=new Date(monday);date.setUTCDate(monday.getUTCDate()+i);
  const key=date.toISOString().slice(0,10);
  return {key,day:date.getUTCDate(),weekday:new Intl.DateTimeFormat('en-IN',{weekday:'short',timeZone:'UTC'}).format(date),kind:calendarPrize(Date.parse(key+'T00:00:00+05:30'))==='10-coins'?'coins' as const:'xp' as const};
 });
 const todayReward=week.find(day=>day.key===todayKey)!;
 const claimed=!!claimedDates[todayKey];
 const locked=busy||pending;
 const ordered=challenges.filter(challenge=>!challenge.milestone).sort((a,b)=>rank(a)-rank(b));
 const milestones=challenges.filter(challenge=>challenge.milestone);
 const completed=ordered.filter(challenge=>challenge.progress>=challenge.target).length;
 const reset=Date.parse(monday.toISOString().slice(0,10)+'T00:00:00+05:30')+7*86400000;
 const minutes=Math.max(0,Math.ceil((reset-now)/60000));
 const countdown=`${Math.floor(minutes/1440)}d ${String(Math.floor(minutes%1440/60)).padStart(2,'0')}h ${String(minutes%60).padStart(2,'0')}m`;
 function rank(challenge:Challenge){return challenge.claimed?2:challenge.progress>=challenge.target?0:1;}
 useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current)},[]);

 async function claim(kind:'coins'|'xp'|'passes',amount:number,perform:()=>Promise<boolean>){
  if(locked)return;
  setPending(true);
  let context:AudioContext|undefined;
  try{
   if(sound){try{context=new AudioContext();void context.resume().catch(()=>{});}catch{}}
   if(!await perform())return;
   setReward({kind,amount,id:Date.now()});
   if(timer.current)clearTimeout(timer.current);
   timer.current=setTimeout(()=>setReward(null),2400);
   if(context?.state==='running'){
    const start=context.currentTime;
    [587.33,739.99,880].forEach((frequency,i)=>{
     const tone=context!.createOscillator(),gain=context!.createGain();
     const time=start+i*.075;tone.frequency.value=frequency;
     gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime(.10,time+.015);gain.gain.exponentialRampToValueAtTime(.001,time+.22);
     tone.connect(gain);gain.connect(context!.destination);tone.start(time);tone.stop(time+.24);
    });
    const playingContext=context;context=undefined;
    setTimeout(()=>void playingContext.close(),500);
   }
  }finally{setPending(false);if(context)void context.close();}
 }
 const dailyClaim=()=>void claim(todayReward.kind,10,onDaily);
 function challengeCard(challenge:Challenge){
  const progress=Math.min(challenge.progress,challenge.target),ready=progress>=challenge.target&&!challenge.claimed;
  const Icon=challenge.milestone?Trophy:challenge.id.includes('room')?DoorOpen:challenge.id.includes('power')?Zap:challenge.id.startsWith('xp')?Sparkles:challenge.id==='seven-daily-rewards'?CalendarDays:challenge.id==='three-wins'?Trophy:Ticket;
  return <article className={'tasks-challenge'+(ready?' tasks-challenge-ready':'')} key={challenge.id}>
   <div className="tasks-challenge-title"><Icon/><b>{challenge.title}</b><span>{challenge.passes?<><Ticket size={16}/> +{challenge.passes} {challenge.passes===1?'Pass':'Passes'}</>:<><Coins size={16}/> +{challenge.coins}</>}</span></div>
   <div className="tasks-challenge-progress"><div role="progressbar" aria-label={challenge.title} aria-valuemin={0} aria-valuemax={challenge.target} aria-valuenow={progress}><i style={{width:`${Math.min(100,progress/challenge.target*100)}%`}}/></div><span>{progress}/{challenge.target}</span></div>
   <div className="tasks-challenge-bottom"><small>{challenge.unlock?`${challenge.unlock} title`:challenge.milestone?'Weekly completion bonus':challenge.passes?'Event Pass reward':'Game Coin reward'}</small>{ready?<button className="gold" disabled={locked} onClick={()=>void claim(challenge.passes?'passes':'coins',challenge.passes||challenge.coins,()=>onChallenge(challenge.id))}>Claim</button>:<span className={challenge.claimed?'tasks-done':'tasks-note'}>{challenge.claimed?<><Check size={16}/> Claimed</>:'In progress'}</span>}</div>
  </article>;
 }
 return <div className="tasks-view">
  <h1>Rewards &amp; Tasks</h1>
  <div className="tasks-balances">
   <div className={reward?.kind==='coins'?'tasks-balance-highlight':''}><Coins/><span>Game Coins</span><b>{coins.toLocaleString('en-IN')}</b></div>
   <div className={reward?.kind==='xp'?'tasks-balance-highlight':''}><Sparkles/><span>Weekly XP</span><b>{xp.toLocaleString('en-IN')}</b></div>
  </div>
  <section className="tasks-panel">
   <h2>Daily rewards</h2>
   <div className="tasks-week">
    {week.map(day=>{
     const collected=!!claimedDates[day.key],isToday=day.key===todayKey,future=day.key>todayKey;
     const label=`${day.weekday} ${day.day}, 10 ${day.kind==='coins'?'Game Coins':'XP'}, ${collected?'claimed':isToday?'today':future?'locked':'missed'}`;
     return <button type="button" key={day.key} className={`tasks-day ${isToday?'today':''} ${collected?'collected':''}`} disabled={!signedIn||locked||!isToday||collected} onClick={dailyClaim} aria-label={label}>
      <span>{day.weekday}</span><b>{day.day}</b>
      {collected?<Check/>:future?<Lock/>:day.kind==='coins'?<Coins/>:<Sparkles/>}
      <small>{collected?'Done':day.kind==='coins'?'10 coins':'10 XP'}</small>
     </button>;
    })}
   </div>
   <div className="tasks-today">
    <div><strong>{claimed?'Today’s reward claimed':`Today: 10 ${todayReward.kind==='coins'?'Game Coins':'XP'}`}</strong><small>Resets at midnight India time</small></div>
    <button type="button" className="gold" disabled={locked||signedIn&&claimed} onClick={signedIn?dailyClaim:onSignIn}>{!signedIn?'Sign in':claimed?'Claimed':locked?'Please wait':'Claim'}</button>
   </div>
   <details className="tasks-calendar"><summary>View calendar</summary>{calendar(dailyClaim)}</details>
  </section>
  <section className="tasks-panel">
   <div className="tasks-heading"><h2>Weekly challenges</h2><small>Resets Monday · earned titles stay</small><b className="weekly-reset-timer">Resets in {countdown}</b></div>
   {!signedIn&&<p className="tasks-note">Sign in to track your weekly challenges.</p>}
   {signedIn&&<><div className="weekly-milestones"><h3>Completion rewards</h3><p>{completed} / {ordered.length} challenges completed</p><div className="tasks-challenge-list">{milestones.map(challengeCard)}</div></div>
   <p className="tasks-note">Round challenges require at least one other player.</p>
   <div className="tasks-challenge-list">{ordered.map(challengeCard)}</div></>}
  </section>
  {children}
  {reward&&<div key={reward.id} className={'tasks-reward-fly '+reward.kind} role="status">{reward.kind==='coins'?<Coins/>:reward.kind==='passes'?<Ticket/>:<Sparkles/>}<b>+{reward.amount} {reward.kind==='coins'?'Game Coins':reward.kind==='passes'?(reward.amount===1?'Event Pass':'Event Passes'):'XP'}</b></div>}
 </div>;
}
