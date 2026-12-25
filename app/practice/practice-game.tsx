'use client';
import Image from 'next/image';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Ticket as TicketIcon,Trophy,Volume2,VolumeX,Pause,Play,ChevronRight,CheckCircle2,Star} from 'lucide-react';
import {advancePractice,calledNumbers,claimPractice,createPractice,markPractice,practiceAccuracy,type PracticeMode,type PracticeRound} from './practice-engine';

function PracticeTicket({round,onMark}:{round:PracticeRound,onMark?:(n:number)=>void}){
 const called=new Set(calledNumbers(round)),marked=new Set(round.marks),complete=round.ended!==undefined;
 return <article className="ticket practice-ticket"><div className="ticket-head"><span><TicketIcon size={16}/> TICKET 01</span><span>{round.marks.length} / 15 marked</span></div><div className="ticket-grid" role="group" aria-label="Practice ticket">
 {round.ticket.cells.flat().map((n,i)=>n===null?<button type="button" key={i} className="blank" disabled aria-hidden="true"/>:<button type="button" key={i} aria-label={`Number ${n}`} aria-pressed={marked.has(n)} disabled={complete} className={[marked.has(n)?'marked':'',!complete&&round.mode==='guided'&&called.has(n)&&!marked.has(n)?'practice-match':''].filter(Boolean).join(' ')} onClick={()=>onMark?.(n)}>{marked.has(n)&&<Star className="mark-star" fill="currentColor"/>}<span>{n}</span></button>)}
 </div></article>;
}
export function PracticeGame(){
 const [round,setRound]=useState<PracticeRound|null>(null),[paused,setPaused]=useState(false),[muted,setMuted]=useState(false),[showBoard,setShowBoard]=useState(false);
 const audio=useRef<HTMLAudioElement|null>(null);
 const finished=round?.ended!==undefined;
 const current=round?.order[round.count-1];
 const isPlaying=!!round&&!finished&&!paused;
 function start(mode:PracticeMode){audio.current?.pause();setPaused(false);setShowBoard(false);setRound(createPractice(mode));}
 function exit(){audio.current?.pause();setPaused(false);setShowBoard(false);setRound(null);}
 const callCount=round?.count??0,callLimit=round?.order.length??0,practiceMode=round?.mode,started=round?.started;
 useEffect(()=>{if(!isPlaying||callCount>=callLimit)return;const timer=window.setTimeout(()=>setRound(r=>r?advancePractice(r):r),practiceMode==='guided'?3500:4500);return()=>clearTimeout(timer);},[callCount,callLimit,started,isPlaying,practiceMode]);
 useEffect(()=>{
  if(!isPlaying||muted||!current||document.visibilityState!=='visible')return;
  const clip=new Audio(`/caller-voice/original/${current}.wav`);audio.current=clip;
  void clip.play().catch(()=>{if(audio.current===clip&&'speechSynthesis'in window){const speech=new SpeechSynthesisUtterance(String(current));speech.lang='en-IN';speechSynthesis.speak(speech);}});
  return()=>{clip.pause();if(audio.current===clip)audio.current=null;if('speechSynthesis'in window)speechSynthesis.cancel();};
 },[current,round?.started,isPlaying,muted]);
 useEffect(()=>{const stop=()=>{if(document.visibilityState!=='visible'){setPaused(true);audio.current?.pause();if('speechSynthesis'in window)speechSynthesis.cancel();}};document.addEventListener('visibilitychange',stop);return()=>document.removeEventListener('visibilitychange',stop);},[]);
 const called=round?calledNumbers(round):[],remaining=round?15-round.marks.length:15;
 return <main className="practice-page">
  <header className="practice-header"><Link href="/" aria-label="Return home" prefetch={false}><ArrowLeft size={20}/><span>Home</span></Link><strong>Practice Mode</strong><Image unoptimized width={1223} height={1286} src="/magical-housee-logo-gold.png" alt="Magical Housee"/></header>
  {!round?<section className="practice-menu">
   <p className="eyebrow">LEARN AT YOUR OWN PACE</p><h1>Ready to practice?</h1><p>Play with a real Housee ticket. No account, coins, or opponent needed.</p>
   <button className="practice-choice" onClick={()=>start('guided')}><span className="practice-choice-icon"><CheckCircle2/></span><span><strong>Learn to Play</strong><small>Step-by-step guidance and highlighted matches.</small></span><ChevronRight/></button>
   <button className="practice-choice" onClick={()=>start('quick')}><span className="practice-choice-icon"><TicketIcon/></span><span><strong>Quick Practice</strong><small>Find matching numbers yourself, just like a real round.</small></span><ChevronRight/></button>
   <p className="practice-note">Practice does not award coins, XP or Event Passes.</p><a href="/how-to-play" className="practice-text-link">Read the full game rules</a>
  </section>:finished?<section className="practice-result">
   <div className="practice-result-hero"><Trophy size={60}/><p className="eyebrow">PRACTICE COMPLETED!</p><h1>Magical Housee!</h1><p>All 15 ticket numbers cleared.</p></div>
   <div className="practice-stat-grid"><div><strong>{round.marks.length}/15</strong><small>Correctly marked</small></div><div><strong>{practiceAccuracy(round)}%</strong><small>Marking accuracy</small></div><div><strong>{round.incorrectAttempts}</strong><small>Incorrect selections</small></div><div><strong>{round.missed.length}</strong><small>Missed on first call</small></div><div><strong>{Math.floor(Math.max(0,round.ended!-round.started)/60000)}m {Math.floor(Math.max(0,round.ended!-round.started)%60000/1000)}s</strong><small>Total time</small></div><div><strong>{called.length}</strong><small>Numbers called</small></div></div>
   {round.missed.length>0&&<p className="practice-note">Numbers you caught later: {round.missed.join(', ')}</p>}
   <PracticeTicket round={round}/><div className="practice-result-actions"><button className="gold" onClick={()=>start(round.mode)}>Practice Again</button><Link className="outline" href="/?play=online" prefetch={false}>Play Online</Link><Link className="outline" href="/" prefetch={false}>Return Home</Link></div>
  </section>:<section className="practice-round">
   <div className="practice-round-label"><span>{round.mode==='guided'?'LEARN TO PLAY':'QUICK PRACTICE'}</span><span>{called.length} / {round.order.length} calls</span></div>
   <div className="practice-caller"><div className="number-ball" aria-label={`Current number ${current}`}>{current}</div><div className="practice-recent"><small>LAST CALLED</small><div>{called.slice(0,-1).slice(-5).reverse().map(n=><span key={n}>{n}</span>)}</div></div><div className="practice-caller-controls"><button className="outline" aria-label={muted?'Enable caller audio':'Mute caller audio'} onClick={()=>setMuted(!muted)}>{muted?<VolumeX size={19}/>:<Volume2 size={19}/>}</button><button className="outline" aria-label={paused?'Resume calls':'Pause calls'} onClick={()=>setPaused(!paused)}>{paused?<Play size={19}/>:<Pause size={19}/>}</button></div></div>
   <div className="practice-progress"><div><strong>{round.marks.length}/15 marked</strong><span>{remaining} remaining</span></div><div className="practice-progress-track"><i style={{width:`${round.marks.length/15*100}%`}}/></div></div>
   <div className={`practice-feedback ${round.feedback}`} role="status" aria-live="polite">{round.message}</div>
   <PracticeTicket round={round} onMark={n=>setRound(r=>r?markPractice(r,n):r)}/>
   <button className="gold practice-claim" onClick={()=>setRound(r=>r?claimPractice(r):r)}>MAGICAL HOUSEE!</button>
   <div className="practice-round-actions"><button className="outline" onClick={()=>setShowBoard(!showBoard)}>{showBoard?'Hide number chart':'Show number chart'}</button><button className="outline" disabled={round.count>=round.order.length} onClick={()=>setRound(r=>r?advancePractice(r):r)}>Next call <ChevronRight size={16}/></button></div>
   {showBoard&&<div className="practice-board" aria-label="Number chart">{Array.from({length:90},(_,i)=>i+1).map(n=><span key={n} className={called.includes(n)?'called':''}>{n}</span>)}</div>}
   <div className="practice-end-note">{paused?'Caller paused. Resume when ready.':round.count===round.order.length?'All calls completed. Catch up on missed numbers and claim your ticket.':'You can pause or call the next number anytime.'}</div>
   <button className="practice-text-link" onClick={exit}>Exit practice</button>
  </section>}
 </main>;
}
