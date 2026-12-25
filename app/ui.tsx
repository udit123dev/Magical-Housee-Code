'use client';
import NextImage from 'next/image';
import Link from 'next/link';
import {memo,useEffect,useEffectEvent,useLayoutEffect,useRef,useState,useSyncExternalStore,type CSSProperties} from 'react';
import {Globe,Users,Trophy,DoorOpen,Volume2,VolumeX,Sparkles,Ticket as TicketIcon,Coins,House,History,Shield,Copy,Star,Plus,Minus,CalendarDays,Download,ClipboardCheck,PlayCircle,Info,ChartNoAxesColumnIncreasing} from 'lucide-react';
import {calendarPrize,callProgress,type Ticket,type Player,type Round,type RoundWinner,type CoinEntry,type Event,type WalletAudit,type RoomRemoval,type RoomReadiness,type RoomSignal} from './engine';
import {RewardedAds} from './rewarded-ads';
import {RedeemPass} from './redeem-pass';
import {FollowShortcut,FollowPanel} from './follow-us';
import {PlayerAvatar} from './avatar-art';
import {AvatarCustomizer,EditPlayerProfile} from './avatar-editor';
import {TasksView} from './tasks-view';
import {AdminEventEditor} from './admin-event-editor';
import {AdminDashboardOverview,AdminSectionNav,AdminPageHeading,AdminSearchBox,AdminEventsList,formatIST} from './admin-console';
import {AdminMatchExport} from './admin-match-export';
import {AdminDeletionRequests} from './account-deletion';
import {PlayerDashboard} from './player-dashboard';
import {RoundResult} from './round-result';
import {RoomReadinessPanel,roomVibrate} from './room-readiness';
import {PublicLobby} from './public-lobby';
import {useInstallApp} from './use-install-app';
import {callText,chooseVoice,exactVoice,voicePacks,type VoicePackId} from './voice-packs';
import {createClient,type SupabaseClient} from '@supabase/supabase-js';
import {PlayerMatchHistory,ProfileMatchHistory,RoundHistoryDetails} from './match-history';
import type {StoredMatchEntry} from './stored-match-history';
type GameAction=Record<string,unknown> & {action:string};
type AdminPlayer=Player & {lifetimeMatchesPlayed?:number};
type GameRound = Omit<Round,'order'|'members'|'claimHold'|'roomRemoved'> & {members:RoundMember[];tickets:Ticket[];called:number[];callLimit:number;claimPaused?:boolean};
type GameData = Omit<ReturnType<typeof import('./engine').view>, 'round'|'stats'|'history'|'player'> & {round:GameRound|null;stats:AdminData['stats'];player:Player|null;history:StoredMatchEntry[];signedOut?:boolean;compact?:boolean;fastRound?:boolean;adminRedirect?:boolean;error?:string;requestReceivedAt?:number};
const signedOutData:GameData={player:null,online:0,events:[],history:[],signedOut:true,round:null,serverNow:0,roomPreview:null,eligibility:null,weeklyChallenges:[],ranking:[],activeEvent:null,admin:false,stats:{rounds:[],players:[]}};
type RoundMember={id:string;name?:string;avatar?:string;count:number};
type MemberTickets={id:string;name:string;tickets:Ticket[]};
type AdminRound=Omit<Round,'members'|'order'> & {members:RoundMember[];memberTickets?:MemberTickets[];called:number[]};
type AdminData={stats:{rounds:AdminRound[];players:AdminPlayer[];walletAudit?:WalletAudit[];playerCount?:number;liveRounds?:number};online?:number};
type EventEntry=Event & {limitReached?:boolean;nextRoundAt:number};
type RoomPreview={id?:string;mode?:string;price?:number;limit?:number;hostName?:string;players?:number;loading?:boolean;error?:string};
type LobbySnapshot={round:string;status:string;host:string;removed?:RoomRemoval;memberIds?:string[];roomReady?:Record<string,RoomReadiness>;roomSignals?:RoomSignal[];roomSignalSeq:number};
type CallSnapshot={round:string;status:string;starts:number;callLimit:number;called:number[];claimPaused?:boolean;progressNotice?:Round['progressNotice'];winner?:RoundWinner;winners?:RoundWinner[];xpEarned?:Record<string,number>;xpSettled?:boolean;tickets?:Ticket[];ended?:number|null;serverNow:number;requestReceivedAt:number};
const labels:Record<string,string>={online:'Online play',power:'Play with powers',room:'Private room','room-power':'Power room',event:'Event round'};
const spinPrizes=[['5-coins','5 Coins'],['5-xp','5 XP'],['10-coins','10 Coins'],['10-xp','10 XP'],['50-coins','50 Coins'],['50-xp','50 XP'],['100-coins','100 Coins'],['100-xp','100 XP'],['event-pass','Event Pass'],['no-reward','No Reward']];
function prizeLabel(key?:string){return spinPrizes.find(([id])=>id===key)?.[1]||'Game Coins';}
function WinnerCelebration(){
 const canvasRef=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=canvasRef.current,ctx=canvas?.getContext('2d');
  if(!canvas||!ctx)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width=0,height=0,scale=1,frame=0,last=0,nextBurst=0,lastSoundBurst=0,stopped=false;
  type Spark={x:number;y:number;lastX:number;lastY:number;vx:number;vy:number;life:number;max:number;hue:number;size:number};
  const sparks:Spark[]=[];
  // Web Audio keeps the celebration audible without creating Android's media card.
  let soundContext:AudioContext|undefined;
  const soundSources:AudioBufferSourceNode[]=[];
  const analysers:{node:AnalyserNode;now:Uint8Array<ArrayBuffer>;previous:Uint8Array<ArrayBuffer>;average:number}[]=[];
  const controller=new AbortController();
  const audioPaths=['/celebration/rocket-1.mp3','/celebration/rocket-2.mp3'];
  const playClips=()=>{
   if(stopped||document.visibilityState!=='visible')return;
   if(soundContext?.state==='suspended')void soundContext.resume().catch(()=>{});
  };
  try{
   soundContext=new AudioContext();
   const context=soundContext;
   void Promise.all(audioPaths.map(async path=>{
    const response=await fetch(path,{signal:controller.signal});
    if(!response.ok)throw Error('Celebration audio is unavailable.');
    return context.decodeAudioData(await response.arrayBuffer());
   })).then(buffers=>{
    if(stopped)return;
    for(const buffer of buffers){
     const source=context.createBufferSource();source.buffer=buffer;source.loop=true;
     const node=context.createAnalyser();node.fftSize=512;node.smoothingTimeConstant=.12;
     const gain=context.createGain();gain.gain.value=.65;
     source.connect(node);node.connect(gain);gain.connect(context.destination);
     analysers.push({node,now:new Uint8Array(node.frequencyBinCount),previous:new Uint8Array(node.frequencyBinCount),average:0});
     soundSources.push(source);
    }
    const startAt=context.currentTime+.05;
    soundSources.forEach(source=>source.start(startAt));
    playClips();
   }).catch(()=>{/* Visual celebration remains available if audio cannot load. */});
   playClips();
  }catch{void soundContext?.close();soundContext=undefined;}
  const soundCrack=()=>{
   if(!soundContext||soundContext.state!=='running'||!soundSources.length)return false;
   let cracked=false;
   for(const entry of analysers){
    entry.node.getByteFrequencyData(entry.now);
    let flux=0,energy=0,riseBins=0;
    for(let i=12;i<Math.min(175,entry.now.length);i++){
     const rise=entry.now[i]-entry.previous[i];flux+=Math.max(0,rise);if(rise>8)riseBins++;
     energy+=entry.now[i];entry.previous[i]=entry.now[i];
    }
    entry.average=entry.average*.92+flux*.08;
    if(energy>1100&&riseBins>18&&flux>600&&flux>entry.average*1.65)cracked=true;
   }
   return cracked;
  };
  const resize=()=>{const box=canvas.getBoundingClientRect();width=box.width;height=box.height;scale=Math.min(1.25,window.devicePixelRatio||1,720/Math.max(1,width,height));canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));ctx.setTransform(scale,0,0,scale,0,0);};
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  const burst=(x:number,y:number,burstHue:number,shot=false)=>{
   const spokes=shot?18:44;
   for(let i=0;i<spokes;i++){
    const angle=i/spokes*Math.PI*2+(Math.random()-.5)*.09;
    const speed=(shot?1.8:2.6)+Math.random()*(shot?1.7:2.5);
    const life=(shot?42:70)+Math.random()*(shot?30:45);
    const hue=i%6===0?48:burstHue+(Math.random()-.5)*14;
    sparks.push({x,y,lastX:x,lastY:y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life,max:life,hue,size:i%5===0?2.1:1.1+Math.random()*.8});
   }
   if(!shot)for(let i=0;i<16;i++){
    const angle=Math.random()*Math.PI*2,speed=.5+Math.random()*1.5,life=78+Math.random()*45;
    sparks.push({x,y,lastX:x,lastY:y,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,life,max:life,hue:burstHue+(Math.random()-.5)*20,size:.7+Math.random()*.6});
   }
   if(sparks.length>240)sparks.splice(0,sparks.length-240);
  };
  const draw=(time:number)=>{
   if(stopped)return;
   frame=requestAnimationFrame(draw);
   if(document.visibilityState!=='visible'||reduced||!width||!height){last=time;return;}
   if(last&&time-last<30)return;
   const step=Math.min(3,last?(time-last)/16.67:1);last=time;
   ctx.clearRect(0,0,width,height);
   ctx.globalCompositeOperation='lighter';
   const audioDriven=!!soundContext&&soundContext.state==='running'&&soundSources.length>0;
   const cracked=audioDriven?soundCrack():time>=nextBurst;
   if(cracked&&time-lastSoundBurst>=540){
    const x=width*(.15+Math.random()*.7),y=height*(.08+Math.random()*.38);
    const colors=[12,42,135,190,265,325];
    burst(x,y,colors[Math.floor(Math.random()*colors.length)]);
    lastSoundBurst=time;
    if(!audioDriven)nextBurst=time+1000;
   }
   for(let i=sparks.length-1;i>=0;i--){
    const spark=sparks[i];
    spark.lastX=spark.x;spark.lastY=spark.y;
    spark.x+=spark.vx*step;spark.y+=spark.vy*step;
    spark.vx*=Math.pow(.985,step);
    spark.vy=spark.vy*Math.pow(.985,step)+.08*step;
    spark.life-=step;
    const opacity=Math.max(0,spark.life/spark.max);
    ctx.strokeStyle=`hsla(${spark.hue},100%,${67+opacity*26}%,${opacity})`;
    ctx.lineWidth=spark.size*opacity;
    ctx.beginPath();ctx.moveTo(spark.x-spark.vx*2.6,spark.y-spark.vy*2.6);ctx.lineTo(spark.x,spark.y);ctx.stroke();
    if(spark.life<=0)sparks.splice(i,1);
   }
   ctx.globalCompositeOperation='source-over';
  };
  const visibility=()=>{if(document.visibilityState==='hidden')void soundContext?.suspend().catch(()=>{});else{last=0;playClips();}};
  const unlock=()=>{playClips();};
  document.addEventListener('visibilitychange',visibility);document.addEventListener('pointerdown',unlock);
  if(!reduced)frame=requestAnimationFrame(draw);
  return()=>{stopped=true;cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('visibilitychange',visibility);document.removeEventListener('pointerdown',unlock);controller.abort();soundSources.forEach(source=>{try{source.stop();}catch{}source.disconnect();});void soundContext?.close();};
 },[]);
 return <div className="winner-celebration" aria-hidden="true"><canvas ref={canvasRef}/></div>;
}
function TaskProgress({title,value,target,unit}:{title:string;value:number;target:number;unit:string}){const done=value>=target;return <div className="task-progress"><div><b>{title}</b><span>{Math.min(value,target)} / {target} {unit} {done?'✅':''}</span></div><div className="task-track" role="progressbar" aria-label={title} aria-valuenow={Math.min(value,target)} aria-valuemin={0} aria-valuemax={target}><span style={{width:`${Math.min(100,Math.max(0,value/target*100))}%`}}/></div></div>}
function DailyCalendar({todayKey,claimedDates,onClaim,disabled}:{todayKey:string;claimedDates:Record<string,string>;onClaim:()=>void;disabled:boolean}){
 const [year,month,today]=todayKey.split('-').map(Number);
 const first=new Date(Date.UTC(year,month-1,1));
 const offset=first.getUTCDay();
 const days=new Date(Date.UTC(year,month,0)).getUTCDate();
 return <div className="daily-calendar"><h3>{new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric',timeZone:'UTC'}).format(first)}</h3><div className="calendar-grid">
  {['S','M','T','W','T','F','S'].map((day,i)=><span className="calendar-weekday" key={i}>{day}</span>)}
  {Array.from({length:offset},(_,i)=><span key={'empty-'+i}/>)}
  {Array.from({length:days},(_,i)=>{const day=i+1,key=`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`,collected=!!claimedDates[key],isToday=day===today;return <button type="button" key={day} className={`${isToday?'today ':''}${collected?'collected':''}`} disabled={!isToday||collected||disabled} aria-label={`${day} ${new Intl.DateTimeFormat('en-IN',{month:'long',timeZone:'UTC'}).format(first)}${collected?', reward collected':isToday?', claim '+prizeLabel(calendarPrize()):''}`} onClick={onClaim}><span className="calendar-day">{day}</span>{collected&&<span className="calendar-tick" aria-hidden="true">✓</span>}</button>})}
 </div></div>;
}
function requestTimestamp(){return {wall:Date.now(),monotonic:performance.now()};}
async function timedGameFetch(input:RequestInfo|URL,init?:RequestInit){const started=requestTimestamp();const response=await fetch(input,init);return {response,started,finished:requestTimestamp()};}
async function gameResponse(response:Response){
 const contentType=response.headers.get('content-type')||'';
 if(!contentType.includes('application/json'))throw Error(`Game service returned ${response.status} ${contentType||'unknown content'} from ${new URL(response.url).pathname}.`);
 return response.json();
}
const fallingCoins=[
 [4,72,15,-2,-22,18],[12,54,19,-11,24,-28],[23,88,17,-7,-30,24],
 [32,46,22,-17,14,-20],[43,66,16,-13,25,32],[54,94,21,-5,-18,-18],
 [63,52,18,-15,28,27],[72,78,23,-9,-25,-31],[81,58,17,-20,17,20],
 [91,83,20,-4,-21,-23],[96,44,24,-14,12,35],[18,60,25,-21,-14,17]
];
const FallingCoins=memo(function FallingCoins(){return <div className="falling-coins" aria-hidden="true">{fallingCoins.map(([x,size,duration,delay,sway,spin],i)=><span key={i} style={{'--coin-x':`${x}%`,'--coin-size':`${size}px`,'--coin-duration':`${duration}s`,'--coin-delay':`${delay}s`,'--coin-sway':`${sway}px`,'--coin-spin':`${spin}deg`} as CSSProperties}/>)}<div className="gold-sand">{Array.from({length:56},(_,i)=><i key={i} style={{'--sand-x':`${(i*37+11)%98}%`,'--sand-y':`${(i*53+17)%94}%`,'--sand-size':`${2+i%3}px`,'--sand-duration':`${10+i%11}s`,'--sand-delay':`-${(i*7%24)}s`,'--sand-x1':`${(i*29)%101-50}px`,'--sand-y1':`${(i*43)%101-50}px`,'--sand-x2':`${(i*61)%121-60}px`,'--sand-y2':`${(i*71)%121-60}px`,'--sand-x3':`${(i*19)%81-40}px`,'--sand-y3':`${(i*31)%81-40}px`} as CSSProperties}/>)}</div></div>});
const Logo=memo(function Logo(){
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const el=canvas.current;if(!el)return;
  const gold=new Image(),white=new Image();
  let timer=0,frame=0,stopped=false;
  const buffers=[document.createElement('canvas'),document.createElement('canvas')];
  const bulbs=[[.5,.245],[.44,.278],[.38,.285],[.32,.29],[.25,.31],[.19,.34],[.12,.37],[.06,.42],[.03,.47],[.97,.47],[.94,.42],[.88,.37],[.81,.34],[.75,.31],[.68,.29],[.62,.285],[.56,.278],[.04,.78],[.09,.83],[.17,.86],[.25,.88],[.33,.9],[.41,.92],[.49,.93],[.57,.92],[.65,.9],[.73,.88],[.81,.86],[.89,.83],[.96,.78]];
  const paint=()=>{
   if(stopped||!buffers[frame].width||document.visibilityState!=='visible')return;
   const ctx=el.getContext('2d');if(!ctx)return;
   ctx.clearRect(0,0,el.width,el.height);ctx.drawImage(buffers[frame],0,0);frame=1-frame;
  };
  const rebuild=()=>{
   if(stopped||!gold.naturalWidth||!white.naturalWidth)return;
   const box=el.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1);
   const width=Math.max(1,Math.round(box.width*dpr)),height=Math.max(1,Math.round(box.height*dpr));
   if(el.width===width&&el.height===height&&buffers[0].width===width&&buffers[0].height===height)return;
   el.width=width;el.height=height;
   const scale=Math.min(width/gold.naturalWidth,height/gold.naturalHeight),w=gold.naturalWidth*scale,h=gold.naturalHeight*scale,x=(width-w)/2,y=(height-h)/2;
   buffers.forEach((buffer,index)=>{
    buffer.width=width;buffer.height=height;const c=buffer.getContext('2d');if(!c)return;
    c.drawImage(gold,x,y,w,h);
    bulbs.forEach((p,i)=>{if((i+index)%2)return;c.save();c.beginPath();c.arc(x+p[0]*w,y+p[1]*h,Math.max(2*dpr,w*.023),0,Math.PI*2);c.clip();c.drawImage(white,x,y,w,h);c.restore();});
   });
   paint();
  };
  const observer=new ResizeObserver(rebuild);observer.observe(el);
  gold.onload=rebuild;white.onload=rebuild;gold.src='/magical-housee-logo-gold.png';white.src='/magical-housee-logo.png';
  rebuild();timer=window.setInterval(paint,300);
  return()=>{stopped=true;clearInterval(timer);observer.disconnect();};
 },[]);
 return <div className="animated-logo"><canvas ref={canvas} className="logo-canvas" role="img" aria-label="Magical Housee illuminated tent marquee logo"/></div>;
});
function OpeningCurtain(){return <div className="opening-stage" aria-label="Opening Magical Housee" role="status" style={{position:'fixed',inset:0,zIndex:10000}}><div className="opening-reveal-logo"><NextImage unoptimized width={1223} height={1286} src="/magical-housee-logo-gold.png" alt="Magical Housee"/></div><div className="opening-curtain opening-curtain-left"/><div className="opening-curtain opening-curtain-right"/><div className="opening-valance"><NextImage unoptimized width={2172} height={310} src="/opening-swag-lights.png" alt="" aria-hidden="true"/></div></div>}

function AdminWalletControls({player,act}:{player:AdminPlayer;act:(action:GameAction)=>Promise<unknown>}){
 const [wallet,setWallet]=useState<'coins'|'giftPoints'>('coins');
 const [amount,setAmount]=useState(0);
 const [reason,setReason]=useState('');
 return <form className="wallet-admin" onSubmit={async e=>{e.preventDefault();if(await act({action:'wallet',playerId:player.id,wallet,amount,reason})){setAmount(0);setReason('');}}}>
  <select aria-label={`Wallet for ${player.name}`} value={wallet} onChange={e=>setWallet(e.target.value as 'coins'|'giftPoints')}><option value="coins">Game Coins</option><option value="giftPoints">Gift Points</option></select>
  <input aria-label={`Amount for ${player.name}`} type="number" step="1" value={amount||''} onChange={e=>setAmount(Number(e.target.value))} placeholder="± amount"/>
  <input aria-label={`Reason for ${player.name}`} value={reason} maxLength={120} onChange={e=>setReason(e.target.value)} placeholder="Required reason"/>
  <div className="wallet-admin-actions">
 <button type="submit" className="gold small" disabled={!amount||!reason.trim()}>Apply</button>
 {player.restrictedAt?<span>Profile permanently restricted.</span>:<button type="button" className="outline small" onClick={()=>{
  if(window.confirm('Permanently restrict '+player.name+' from playing with this profile?')){
   void act({action:'restrictPlayer',playerId:player.id});
  }
 }}>Restrict player</button>}
  </div>
 </form>;
}

function AdminMatchCard({round,players}:{round:AdminRound;players:AdminPlayer[]}){
 const [opened,setOpened]=useState(false);const tickets=(round.members||[]).reduce((sum:number,m:RoundMember)=>sum+m.count,0),winners=round.winners?.length?round.winners:round.winner?[round.winner]:[],payout=winners.reduce((n:number,w:RoundWinner)=>n+(w.payout||0),0),mode=({'online':'Online','power':'Power','room':'Private room','room-power':'Power room','event':'Event'} as Record<string,string>)[round.mode]||round.mode;const state=round.status==='playing'?'Live':round.status==='waiting'?'Waiting':round.cancelledAt?'Cancelled · passes refunded':round.status==='finished'?'Finished':round.status;return <details className="history-round admin-round admin-match-card" onToggle={e=>setOpened(e.currentTarget.open)}><summary><div className="admin-match-identity"><b>{round.id}</b><time>{formatIST(round.starts||round.created)}</time></div><span className="admin-match-mode">{mode}<span className={'admin-status '+round.status}>{state}</span></span><span className="admin-match-counts">{round.members?.length||0} players · {tickets} tickets</span><div className="admin-match-winner"><span>{winners.length?winners.map((w:RoundWinner)=>w.name).join(', '):'No winner'}{winners.length?` · ${payout} coins`:''}</span><strong>View details</strong></div></summary>{opened&&<div className="admin-match-expanded"><div className="admin-match-facts"><span>Created: {formatIST(round.created)}</span><span>Ended: {formatIST(round.ended||0)}</span><span>{round.mode==='event'?`${round.prizeCoins??round.price} prize coins · 1 pass per ticket`:`${round.price} coins per ticket`}</span></div><h3>Player performance</h3><div className="admin-match-members">{(round.memberTickets||[]).map((m:MemberTickets)=>{const p=players.find(p=>p.id===m.id),won=winners.filter((w:RoundWinner)=>w.id===m.id),coins=won.reduce((n:number,w:RoundWinner)=>n+(w.payout||0),0);return <div key={m.id}><b>{m.name}</b><small>{p?.publicId||'Player ID unavailable'}</small><span>{m.tickets.length} tickets · {coins} coins won</span><span>{round.xpEarned?.[m.id]===undefined?'XP not recorded':`${round.xpEarned[m.id]} XP`}</span><span className={'admin-status '+(won.length?'playing':'finished')}>{won.length?'Won':round.status==='finished'?'Not won':state}</span></div>})}</div><RoundHistoryDetails round={round} members={round.memberTickets||[]}/></div>}</details>
}
function AdminRoundList({title,rounds,players}:{title:string;rounds:AdminRound[];players:AdminPlayer[]}){return <section className="panel admin-match-list"><div className="admin-card-title"><h2>{title}</h2><span className="admin-count">{rounds.length}</span></div>{rounds.length?rounds.slice().sort((a,b)=>b.created-a.created).map(round=><AdminMatchCard key={round.id} round={round} players={players}/>):<p className="admin-secondary">No matches found.</p>}</section>}

function AdminCompletedTasks({player}:{player:AdminPlayer}){
 const calendar = Object.entries(player.dailyClaims||{}).sort(([a],[b])=>b.localeCompare(a));
 const passes = player.weeklyPassClaims||[];
 const weekly = (player.coinHistory||[]).filter((entry:{reason:string})=>entry.reason.startsWith('Weekly task: '));
 return <section className="admin-completed-tasks">
  <h3>Completed tasks</h3>
  {!calendar.length&&!weekly.length&&!passes.length?<p>No recorded task claims.</p>:<>
   {calendar.length>0&&<><h4>Daily calendar claims</h4><ul>{calendar.map(([day,reward])=><li key={day}>{day} · {prizeLabel(String(reward))}</li>)}</ul></>}
   {passes.length>0&&<><h4>Weekly Event Pass claims</h4><ul>{passes.map((entry:{id:string;title:string;passes:number;at:number})=><li key={entry.id}>{entry.title} · {entry.passes} Event Pass{entry.passes===1?'':'es'} · {new Date(entry.at).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})}</li>)}</ul></>}
   {weekly.length>0&&<><h4>Weekly challenge claims</h4><ul>{weekly.map((entry:{id:string;reason:string;at:number;amount:number})=><li key={entry.id}>{entry.reason.slice('Weekly task: '.length)} · {entry.amount} coins · {new Date(entry.at).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})}</li>)}</ul></>}
  </>}
 </section>;
}

function AdminPlayerCard({player,act,serial,now}:{player:AdminPlayer;serial:number;now:number;act:(action:GameAction)=>Promise<unknown>}){
 const [history,setHistory]=useState<StoredMatchEntry[]|null>(null),[historyError,setHistoryError]=useState(false),[loading,setLoading]=useState(false),[open,setOpen]=useState(false),[tab,setTab]=useState('profile');const joinedAt=player.joinedAt??player.coinHistory?.find((entry:CoinEntry)=>entry.reason==='Welcome bonus')?.at;
 async function loadHistory(){if(loading)return;setLoading(true);setHistoryError(false);try{const result=await act({action:'adminPlayerHistory',playerId:player.id});if(Array.isArray(result))setHistory(result as StoredMatchEntry[]);else setHistoryError(true)}catch{setHistoryError(true)}finally{setLoading(false)}}
 const status=player.restrictedAt?'Restricted':player.seen>now-45000?'Online':'Active';return <details className="admin-player admin-player-card" onToggle={e=>setOpen(e.currentTarget.open)}><summary className="admin-player-summary"><span aria-label="Serial number">{serial}</span><div className="admin-player-list-identity"><span className="avatar"><PlayerAvatar value={player.avatar}/></span><div><b>{player.name}</b><small>{player.publicId||'Assigning ID…'}</small></div></div><b>{Number(player.coins||0).toLocaleString('en-IN')} coins</b><span className="admin-player-email">{player.email||'Email unavailable'}</span><span className={'admin-status '+status.toLowerCase()}>{status}</span><strong>View</strong></summary>{open&&<div className="admin-player-detail"><div className="admin-player-tabs" role="group" aria-label="Player details">{[['profile','Profile'],['history','History'],['wallet','Wallet'],['tasks','Tasks']].map(([key,label])=><button key={key} type="button" className={tab===key?'active':''} onClick={()=>{setTab(key);if(key==='history'&&!history)void loadHistory()}}>{label}</button>)}</div>{tab==='profile'?<><div className="admin-player-head"><span className="avatar"><PlayerAvatar value={player.avatar}/></span><span><b>{player.name}</b><small>{player.publicId||'Assigning ID…'}</small></span><span><b>{Number(player.coins||0).toLocaleString()}</b><small>Game Coins</small></span><span><b>{(player.playerXp||0).toLocaleString()}</b><small>Player XP</small></span><span className="admin-lifetime-count"><b>{typeof player.lifetimeMatchesPlayed==='number'?player.lifetimeMatchesPlayed.toLocaleString('en-IN'):'—'}</b><small>Matches played since joining</small></span><span><b>{player.eventPasses||0}</b><small>Event Passes</small></span><span><b>{player.giftPoints||0}</b><small>Gift Points</small></span><span><b>{player.referral}</b><small>{player.referredBy?'Referred player':'Referral code'}</small></span><span><b>{player.email||'Not available until next sign-in'}</b><small>Sign-in email</small></span><span><b>{player.phone||player.mobileNumber||'Not provided'}</b><small>{player.phone?'Verified mobile number':'Player-entered mobile · unverified'}</small></span><span><b>{joinedAt?new Date(joinedAt).toLocaleDateString('en-IN',{dateStyle:'medium',timeZone:'Asia/Kolkata'}):'14.11.2026'}</b><small>Date of joining</small></span><span><b>{status}</b><small>Last seen {formatIST(player.seen)}</small></span></div><AdminWalletControls player={player} act={act}/></>:tab==='history'?<div>{loading?<p role="status">Loading game history…</p>:historyError?<><p role="alert">Could not load history.</p><button className="outline small" onClick={()=>void loadHistory()}>Retry</button></>:history?<PlayerMatchHistory history={history}/>:<button className="outline" onClick={()=>void loadHistory()}>Load game history</button>}</div>:tab==='wallet'?<div><h3>Wallet transaction history</h3><AdminWalletControls player={player} act={act}/>{(player.coinHistory||[]).length?(player.coinHistory||[]).map((entry:CoinEntry)=><div className="admin-player-transaction" key={entry.id}><span><b>{entry.reason}</b><small>{formatIST(entry.at)}{entry.roundId?` · ${entry.roundId}`:''}</small></span><b className={entry.amount>=0?'admin-credit':'admin-debit'}>{entry.amount>0?'+':''}{entry.amount}</b><small>Balance: {entry.balance}</small></div>):<p className="admin-secondary">No recorded wallet transactions.</p>}</div>:<AdminCompletedTasks player={player}/>}</div>}</details>;
}

function AdminMatchesDirectory({data,query,mode,now}:{now:number;data:AdminData;query:string;mode:'all'|'regular'|'event'|'live'|'completed-today'}){
 const [visible,setVisible]=useState(15);const [paginationKey,setPaginationKey]=useState(query+mode);if(paginationKey!==query+mode){setPaginationKey(query+mode);setVisible(15);}const q=query.trim().toLowerCase(),rounds=(data.stats?.rounds||[]).filter((r:AdminRound)=>(mode==='all'||mode==='live'&&r.status==='playing'||mode==='completed-today'&&r.status==='finished'&&!r.cancelledAt&&Math.floor(((r.ended??r.created)+19800000)/86400000)===Math.floor((now+19800000)/86400000)||mode==='regular'&&r.mode!=='event'||mode==='event'&&r.mode==='event')&&(!q||String(r.id).toLowerCase().includes(q)||r.memberTickets?.some((m:MemberTickets)=>String(m.name||'').toLowerCase().includes(q)||(data.stats.players||[]).some((p:AdminPlayer)=>p.id===m.id&&String(p.publicId||'').includes(q))))).slice().sort((a:AdminRound,b:AdminRound)=>b.created-a.created);
 return <><div className="admin-list-caption"><b>{rounds.length} matching records</b><small>Recent records or server search results · historical exports available in Reports</small></div><AdminRoundList title={mode==='live'?'Live rounds':mode==='completed-today'?'Completed today':mode==='regular'?'Regular matches':mode==='event'?'Event matches':'Match records'} rounds={rounds.slice(0,visible)} players={data.stats.players||[]}/>{rounds.length>visible&&<button className="outline admin-load-more" onClick={()=>setVisible(v=>v+15)}>Load more matches</button>}</>;
}
function AdminPlayersDirectory({data,query,act,token,filter,setFilter,now}:{now:number;data:AdminData;query:string;act:(a:GameAction)=>Promise<unknown>;token:string;filter:string;setFilter:(s:string)=>void}){
 const [visible,setVisible]=useState(20);const [paginationKey,setPaginationKey]=useState(query+filter);if(paginationKey!==query+filter){setPaginationKey(query+filter);setVisible(20);}const q=query.trim().toLowerCase(),players=(data.stats?.players||[]).filter((p:AdminPlayer)=>(filter==='all'||filter==='restricted'&&p.restrictedAt||filter==='online'&&p.seen>now-45000||filter==='today'&&Math.floor(((p.joinedAt||0)+19800000)/86400000)===Math.floor((now+19800000)/86400000)||filter==='active'&&!p.restrictedAt)&&(!q||String(p.name||'').toLowerCase().includes(q)||String(p.publicId||'').includes(q)||String(p.email||'').toLowerCase().includes(q)));
 return <><div className="admin-match-filters admin-five-filters" role="group" aria-label="Player status">{[['all','All'],['online','Online'],['today','New today'],['active','Active'],['restricted','Restricted']].map(([key,label])=><button key={key} type="button" className={filter===key?'active':''} onClick={()=>setFilter(key)}>{label}</button>)}</div><section className="panel admin-players admin-directory"><div className="admin-card-title"><h2>{filter==='today'?'New players today':filter==='online'?'Online players':filter==='restricted'?'Restricted players':filter==='active'?'Active players':'Registered players'}</h2><span className="admin-count">{players.length}</span></div><div className="admin-player-table-head"><span>No.</span><span>Player / ID</span><span>Balance</span><span>Email</span><span>Status</span><span>Details</span></div>{players.length?players.slice(0,visible).map((player:AdminPlayer,index:number)=><AdminPlayerCard now={now} key={player.id} serial={index+1} player={player} act={act}/>):<p className="admin-secondary">No matching players.</p>}{players.length>visible&&<button type="button" className="outline admin-load-more" onClick={()=>setVisible(v=>v+20)}>Load more players</button>}</section>{filter==='all'&&<details className="admin-deletion-section panel"><summary>Account deletion requests</summary><AdminDeletionRequests token={token}/></details>}</>;
}
function AdminWalletAudit({data}:{data:AdminData}){const players=data?.stats?.players||[],audit=data?.stats?.walletAudit||[];return <section className="panel admin-audit"><h2>Wallet audit trail</h2>{audit.length?audit.slice(0,25).map((entry:WalletAudit)=>{const player=players.find((p:AdminPlayer)=>p.id===entry.playerId);return <div className="table-row" key={entry.id}><span><b>{entry.amount>0?'+':''}{entry.amount} {entry.wallet==='coins'?'coins':'gift points'}</b><small>{player?.name||'Player unavailable'}</small></span><span>{entry.reason}</span><small>{formatIST(entry.at)}</small></div>}):<p className="admin-secondary">Wallet changes made by admins will appear here.</p>}</section>}

// Daily ad counters are browser storage state; use an external store for hydration-safe reads.
function adStorageKey(){const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(Date.now());return `magical-housee-rewarded-ads:${day}`;}
function adSnapshot(){try{return Math.min(20,Number(localStorage.getItem(adStorageKey()))||0);}catch{return 0;}}
function subscribeAds(callback:()=>void){window.addEventListener('storage',callback);window.addEventListener('housee-ad-count',callback);const timer=window.setInterval(callback,60000);return()=>{window.removeEventListener('storage',callback);window.removeEventListener('housee-ad-count',callback);clearInterval(timer);};}
let referralVisibleSnapshot=false;
function subscribeReferral(callback:()=>void){window.addEventListener('housee-referral-visibility',callback);return()=>window.removeEventListener('housee-referral-visibility',callback);}
function readReferralVisibility(){return referralVisibleSnapshot;}
function setReferralVisibility(visible:boolean){if(referralVisibleSnapshot===visible)return;referralVisibleSnapshot=visible;window.dispatchEvent(new Event('housee-referral-visibility'));}
function beginReferralVisit(){const day=new Date(Date.now()+19800000).toISOString().slice(0,10);const key=`magical-housee-referral-views:${day}`;let views=0;try{views=Math.max(0,Number(localStorage.getItem(key))||0);if(views<3)localStorage.setItem(key,String(views+1));}catch{}setReferralVisibility(views<3);}
function finishReferralVisit(){setReferralVisibility(false);}
function dismissReferralVisit(){setReferralVisibility(false);}
export default function Housee({adminApp=false}:{adminApp?:boolean}){
 const [showOpening,setShowOpening]=useState(!adminApp);
 useEffect(()=>{if(adminApp||!showOpening)return;const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;const timer=window.setTimeout(()=>setShowOpening(false),reduced?0:2600);return()=>window.clearTimeout(timer);},[adminApp,showOpening]);
 const [adminSearch,setAdminSearch]=useState('');
 const adminSearchRef=useRef('');
 const [adminHistoryMode,setAdminHistoryMode]=useState<'all'|'regular'|'event'|'live'|'completed-today'>('all');
 const [adminPlayerFilter,setAdminPlayerFilter]=useState('all'),[adminEventScope,setAdminEventScope]=useState<'all'|'upcoming'>('all');const adminScopeRef=useRef('');
 const [adminRefreshKey,setAdminRefreshKey]=useState(0),[adminEventEditorOpen,setAdminEventEditorOpen]=useState(false);
 const adminSearchTimer=useRef<number|undefined>(undefined);
 const [spinAnimating,setSpinAnimating]=useState(false),[spinRevealed,setSpinRevealed]=useState(true),[spinTarget,setSpinTarget]=useState(0),[spinCelebrating,setSpinCelebrating]=useState(false),[spinAudioActive,setSpinAudioActive]=useState(false);
  const adCount=useSyncExternalStore(subscribeAds,adSnapshot,()=>0);
  const [rewardedAvailable,setRewardedAvailable]=useState(false);
  useEffect(()=>{let active=true;fetch('/api/ads/config').then(response=>response.json() as Promise<{unit?:string|null}>).then(config=>{if(active)setRewardedAvailable(!!config.unit);}).catch(()=>{});return()=>{active=false;};},[]);
  function recordAd(){try{localStorage.setItem(adStorageKey(),String(Math.min(20,adSnapshot()+1)));window.dispatchEvent(new Event('housee-ad-count'));}catch{/* Browser storage may be unavailable. */}}
 const spinSound=useRef<AudioContext|null>(null);
 const spinWheel=useRef<HTMLDivElement|null>(null);
 const spinTimeout=useRef<ReturnType<typeof setTimeout>|null>(null);
 const spinResumeTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const spinOpen=useRef(false);
 const spinRewarded=useRef(false);
 useEffect(()=>()=>{if(spinTimeout.current)clearTimeout(spinTimeout.current);if(spinResumeTimer.current)clearTimeout(spinResumeTimer.current);void spinSound.current?.close();},[]);
 const [data,setData]=useState<GameData|null>(null),[authReady,setAuthReady]=useState(false),[screen,setScreen]=useState('home'),[modal,setModal]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[claimPending,setClaimPending]=useState<string|null>(null),[name,setName]=useState(''),[avatar,setAvatar]=useState('mh2:0'),[price,setPrice]=useState(10),[count,setCount]=useState(1),[mode,setMode]=useState('online'),[limit,setLimit]=useState(5),[room,setRoom]=useState(''),[roomPreview,setRoomPreview]=useState<RoomPreview|null>(null),[shareRoomId,setShareRoomId]=useState(''),[referralCode,setReferralCode]=useState(''),[music,setMusic]=useState(true),[voice,setVoice]=useState<VoicePackId>('original'),[voices,setVoices]=useState<SpeechSynthesisVoice[]>([]),[board,setBoard]=useState(false),[roundInfo,setRoundInfo]=useState(false),[now,setNow]=useState(()=>Date.now()),[signup,setSignup]=useState(false),[socialReady,setSocialReady]=useState(false),[facebookReady,setFacebookReady]=useState(false);
 const lastSpoken=useRef(''),requestSeq=useRef(0),refreshing=useRef(false),callRefreshing=useRef(false),urgentRefresh=useRef(false),mutating=useRef(false),markQueue=useRef<{round:string;ticket:string;number:number}[]>([]),markFlushTimer=useRef<number|null>(null),markDesired=useRef(new Map<string,boolean>()),savingMarks=useRef(false),claiming=useRef(false),musicContext=useRef<AudioContext|null>(null),musicBuffer=useRef<AudioBuffer|null>(null),musicLoading=useRef<Promise<AudioBuffer>|null>(null),musicSource=useRef<AudioBufferSourceNode|null>(null),musicStarting=useRef(false),musicGeneration=useRef(0),musicStartedAt=useRef(0),musicOffset=useRef(0),callerAudio=useRef<HTMLAudioElement|null>(null),serverClock=useRef({at:0,perf:0,networkMs:Infinity,hasCall:false}),socialClient=useRef<SupabaseClient|null>(null),socialToken=useRef('');
 useEffect(()=>{if(!notice)return;const timer=window.setTimeout(()=>setNotice(""),4500);return()=>window.clearTimeout(timer);},[notice]);
 const {installed:appInstalled,canPrompt:canInstallApp,install:installApp}=useInstallApp();
 const p=data?.player,r=data?.round;
 const [accessToken,setAccessToken]=useState('');
 const [stagingEmailEnabled,setStagingEmailEnabled]=useState(false),[testEmail,setTestEmail]=useState(''),[testPassword,setTestPassword]=useState('');
 const [roomIntent,setRoomIntent]=useState<'create'|'join'>('create');
 const isPrivateMode=mode.startsWith('room');
 const joiningPrivateRoom=isPrivateMode&&roomIntent==='join';
 const lobbyMemberIds=useRef('');const memberIds=(r?.members||[]).map((m:RoundMember)=>m.id).sort().join('|');useLayoutEffect(()=>{lobbyMemberIds.current=memberIds;},[memberIds]);
 const roomRemovalSeen=useRef('');
 function showRoomRemoval(removal:RoomRemoval|null|undefined,receivedAt:number){if(!removal?.roundId||receivedAt-removal.at>600000)return;const key='housee-room-removal:'+removal.roundId+':'+removal.at;if(roomRemovalSeen.current===key)return;try{if(sessionStorage.getItem(key))return;sessionStorage.setItem(key,'1');}catch{}roomRemovalSeen.current=key;setNotice(`The host removed you from the room. ${removal.refund} Game Coins refunded.`);roomVibrate([120,80,120]);}
 function consumeOnlineLink(snapshot:GameData){
  if(adminApp)return;
  const url=new URL(location.href);
  if(url.searchParams.get('play')!=='online'||url.searchParams.has('room'))return;
  url.searchParams.delete('play');history.replaceState(history.state,'',url.pathname+url.search+url.hash);
  if(!snapshot.round){setMode('online');setRoom('');setCount(1);setModal(snapshot.player?'join':'login');}
 }
 const [onlineList,setOnlineList]=useState<{players:{name:string;avatar:string}[];total:number}|null>(null);
 const [onlineListError,setOnlineListError]=useState(false);
 const [onlineModal,setOnlineModal]=useState(modal);
 if(onlineModal!==modal){setOnlineModal(modal);if(modal==='online'){setOnlineList(null);setOnlineListError(false);}}
 useEffect(()=>{
  if(modal!=='online')return;
  const controller=new AbortController();
  let timer:ReturnType<typeof setTimeout>;
  const loadOnline=async()=>{
   try{
    const response=await fetch('/api/online',{headers:{Authorization:'Bearer '+socialToken.current},signal:controller.signal});
    if(!response.ok)throw Error('Could not load online players.');
    const result=await response.json() as {players:{name:string;avatar:string}[];total:number};
    if(!controller.signal.aborted){setOnlineList(result);setOnlineListError(false);}
   }catch{
    if(!controller.signal.aborted)setOnlineListError(true);
   }finally{
    if(!controller.signal.aborted)timer=setTimeout(loadOnline,15000);
   }
  };
  void loadOnline();
  return()=>{controller.abort();clearTimeout(timer);};
 },[modal]);
 const [previousSpinModal,setPreviousSpinModal]=useState(modal);
 if(previousSpinModal!==modal){setPreviousSpinModal(modal);if(modal!=='spin'){setSpinAnimating(false);setSpinRevealed(true);setSpinCelebrating(false);setSpinAudioActive(false);}}
 useEffect(()=>{spinOpen.current=modal==='spin';if(modal!=='spin'){const context=spinSound.current;spinSound.current=null;if(context)void context.close().catch(()=>{});if(spinTimeout.current)clearTimeout(spinTimeout.current);if(spinResumeTimer.current)clearTimeout(spinResumeTimer.current);}},[modal]);
 useEffect(()=>{if(adminApp||!data)return;try{if(r){sessionStorage.setItem('magical-housee-active-round','1');}else{sessionStorage.removeItem('magical-housee-active-round');document.documentElement.classList.remove('skip-round-opening');}}catch{}},[adminApp,data,r]);
 if(r?.mode?.startsWith('room')&&modal==='join'&&room===r.id)setModal('');
 const pollingContext=useRef({adminApp,screen,modal,roundStatus:r?.status||''});
 useLayoutEffect(()=>{pollingContext.current={adminApp,screen,modal,roundStatus:r?.status||''};},[adminApp,screen,modal,r?.status]);
 const onReferralHome=!adminApp&&!!data&&screen==='home'&&!r;
 const referralVisible=useSyncExternalStore(subscribeReferral,readReferralVisibility,()=>false);
 useEffect(()=>{if(!onReferralHome){finishReferralVisit();return;}beginReferralVisit();return finishReferralVisit;},[onReferralHome]);
 const [editingEventId,setEditingEventId]=useState('');
 function editEvent(event:{id:string}){setAdminEventEditorOpen(true);setEditingEventId(event.id);setScreen('events');window.scrollTo({top:0,behavior:'smooth'});}
 function clearEventForm(){setEditingEventId('');}
 const navRef=useRef<{screen:string;modal:string;round:Pick<AdminRound,'id'|'status'> & {tickets?:Ticket[]}|null}>({screen:'home',modal:'',round:null});
 useLayoutEffect(()=>{navRef.current={screen,modal,round:r??null};},[screen,modal,r]);
 useEffect(()=>{
  const current=history.state;
  if(current?.magicalHousee&&current.screen===screen&&current.modal===modal&&current.round===(r?.id||null))return;
  history.pushState({magicalHousee:true,screen,modal,round:r?.id||null},'');
 },[screen,modal,r?.id]);
 const todayKey=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
 const spinUsed=p?.lastSpinDay===todayKey;
 const savedSpinIndex=spinPrizes.findIndex(([key])=>key===p?.lastSpinPrize);
 const shownSpinAngle=spinTarget||(spinUsed&&!spinAnimating&&savedSpinIndex>=0?360-36*savedSpinIndex:0);
 function spinLabelFlipped(index:number){
  const angle=((index*36+(spinAnimating?54:shownSpinAngle||54)-90)%360+360)%360;
  return angle>90&&angle<270;
 }
 const spinResetSeconds=Math.ceil((86400000-((now+19800000)%86400000))/1000);
 const spinResetCountdown=[Math.floor(spinResetSeconds/3600),Math.floor(spinResetSeconds%3600/60),spinResetSeconds%60].map(value=>String(value).padStart(2,'0')).join(':');
 const matchedRoom=room&&roomPreview?.id===room.trim().toUpperCase()?roomPreview:null;
 const ticketCap=mode==='event'?Math.min(data?.activeEvent?.maxTickets||5,p?.eventPasses||0):isPrivateMode?(joiningPrivateRoom?(matchedRoom?.limit||1):limit):5;
 const roomJoinReady=!joiningPrivateRoom||!!matchedRoom;
 function overlayPendingMarks(snapshot:GameData|null){if(!markDesired.current.size||!snapshot?.round?.tickets)return snapshot;return{...snapshot,round:{...snapshot.round,tickets:snapshot.round.tickets.map((ticket:Ticket)=>{const marks=new Set(ticket.marks);for(const [key,selected] of markDesired.current){const separator=key.lastIndexOf(':');if(key.slice(0,separator)!==ticket.id)continue;const number=Number(key.slice(separator+1));if(selected)marks.add(number);else marks.delete(number);}return{...ticket,marks:[...marks]};})}};}
 function mergeFastRound(snapshot:GameData|null,previous:GameData|null){if(!snapshot?.fastRound||!snapshot.round||!previous?.round||previous.round.id!==snapshot.round.id)return snapshot;if(previous.round.status==='finished'&&snapshot.round.status!=='finished')return previous;return{...previous,round:{...previous.round,...snapshot.round},player:snapshot.player?{...previous.player,...snapshot.player}:previous.player,serverNow:snapshot.serverNow};}
 function keepLatestCall(snapshot:GameData|null,previous:GameData|null){if(snapshot?.round?.id===previous?.round?.id&&snapshot?.round?.status==='waiting'&&previous?.round?.status==='waiting'&&(previous.round.roomSignalSeq||0)>(snapshot.round.roomSignalSeq||0)){snapshot={...snapshot,round:{...snapshot.round,roomReady:previous.round.roomReady,roomSignals:previous.round.roomSignals,roomSignalSeq:previous.round.roomSignalSeq}};} if(snapshot?.round?.id&&snapshot.round.id===previous?.round?.id&&previous.round.status==='finished'&&snapshot.round.status!=='finished')return {...snapshot,round:previous.round};if(snapshot?.round?.id&&snapshot.round.status!=='finished'&&snapshot.round.id===previous?.round?.id&&previous.round.called?.length>snapshot.round.called?.length)return{...snapshot,round:{...snapshot.round,status:previous.round.status==='playing'?'playing':snapshot.round.status,called:previous.round.called}};return snapshot;}
 function estimatedServerNow(){const clock=serverClock.current;return clock.perf?clock.at+performance.now()-clock.perf:Date.now();}
 function syncServerTime(serverNow:number,startedAt:number,requestReceivedAt:number|undefined,source:'game'|'call',finishedAt:number,finishedPerf:number){
  const total=finishedAt-startedAt,processing=Number.isFinite(requestReceivedAt)?serverNow-requestReceivedAt!:0;
  if(!Number.isFinite(serverNow)||total<0||total>10000||processing<0||processing>total+250)return;
  const networkMs=Math.max(0,total-processing),clock=serverClock.current;
  if(clock.hasCall&&source==='game'&&finishedPerf-clock.perf<60000)return;
  if(source==='call'&&clock.hasCall&&networkMs>clock.networkMs+50&&finishedPerf-clock.perf<60000)return;
  const offset=Number.isFinite(requestReceivedAt)?((requestReceivedAt!-startedAt)+(serverNow-finishedAt))/2:serverNow-(startedAt+finishedAt)/2;
  serverClock.current={at:finishedAt+offset,perf:finishedPerf,networkMs,hasCall:source==='call'||clock.hasCall};
 }
 async function refreshCall(roundId:string){if(claiming.current||callRefreshing.current||document.visibilityState!=='visible'||!socialToken.current)return;callRefreshing.current=true;try{const {response,started,finished}=await timedGameFetch('/api/call?round='+encodeURIComponent(roundId),{headers:{Authorization:`Bearer ${socialToken.current}`}});if(!response.ok)return;const call=await gameResponse(response) as CallSnapshot;if(claiming.current||call.round!==roundId||!Array.isArray(call.called))return;syncServerTime(call.serverNow,started.wall,call.requestReceivedAt,'call',finished.wall,finished.monotonic);if(call.status==='finished'){setData((previous)=>previous?.round?.id===roundId?{...previous,round:{...previous.round,status:'finished',claimPaused:false,called:call.called,winner:call.winner,winners:call.winners,xpEarned:call.xpEarned,xpSettled:call.xpSettled,tickets:call.tickets||previous.round.tickets,ended:call.ended??undefined,progressNotice:call.progressNotice}}:previous);void refresh(true);return call;}setData((previous)=>{if(previous?.round?.id!==roundId||previous.round.status==='finished'||previous.round.called?.length>call.called.length)return previous;
 const notice=previous.round.progressNotice;
 if(previous.round.status===call.status&&previous.round.starts===call.starts&&previous.round.claimPaused===call.claimPaused&&previous.round.called?.length===call.called.length&&notice?.at===call.progressNotice?.at&&notice?.id===call.progressNotice?.id&&notice?.cleared===call.progressNotice?.cleared)return previous;return{...previous,round:{...previous.round,status:call.status,starts:call.starts,claimPaused:call.claimPaused,callLimit:call.callLimit,called:call.called,progressNotice:call.progressNotice}};});return call;}catch{/* The full game refresh remains the fallback. */}finally{callRefreshing.current=false;}}
 async function refresh(urgent=false){if(claiming.current){urgentRefresh.current=true;return;}if(mutating.current){if(urgent)urgentRefresh.current=true;return;}if(refreshing.current){if(urgent)urgentRefresh.current=true;return;}refreshing.current=true;const seq=requestSeq.current;try{const context=pollingContext.current;const compact=!adminApp&&context.screen!=='profile'&&context.modal!=='tasks';const query=adminApp?'?'+new URLSearchParams({search:adminSearchRef.current.trim(),scope:adminScopeRef.current}).toString():compact?'?compact=1':'';const {response,started,finished}=await timedGameFetch('/api/game'+query,{headers:{...(adminApp?{'X-Housee-App':'admin'}:{}),...(socialToken.current?{Authorization:'Bearer '+socialToken.current}:{})}});const d=await gameResponse(response) as GameData;if(claiming.current){urgentRefresh.current=true;return;}if(seq!==requestSeq.current)return;if(d.adminRedirect&&!adminApp){location.replace('/admin');return;}if(response.status===401){setData(signedOutData);consumeOnlineLink(signedOutData);return;}if(d.error)throw Error(d.error);showRoomRemoval(d.player?.lastRoomRemoval,finished.wall);consumeOnlineLink(d);syncServerTime(d.serverNow,started.wall,d.requestReceivedAt,'game',finished.wall,finished.monotonic);setData((previous)=>keepLatestCall(overlayPendingMarks(d.compact?{...d,history:previous?.player?.id===d.player?.id?previous?.history||[]:[],weeklyChallenges:previous?.player?.id===d.player?.id?previous?.weeklyChallenges||[]:[]}:d),previous));setError('');}catch(e){if(seq===requestSeq.current)setError((e as Error).message);}finally{refreshing.current=false;if(urgentRefresh.current){urgentRefresh.current=false;void refresh(true);}}}
 const refreshFromEffect=useEffectEvent((urgent=false)=>refresh(urgent));
 const refreshCallFromEffect=useEffectEvent((roundId:string)=>refreshCall(roundId));
 useEffect(()=>{let active=true;let unsubscribe:(()=>void)|undefined;fetch('/api/auth/config').then(r=>r.json() as Promise<{enabled?:boolean;url?:string;publishableKey?:string;facebookEnabled?:boolean;stagingEmailEnabled?:boolean}>).then(async config=>{if(!active)return;try{const saved=localStorage.getItem('magical-housee-caller-pack-v3');if(saved&&voicePacks.some(pack=>pack.id===saved))setVoice(saved as VoicePackId);}catch{}const q=new URLSearchParams(location.search);setReferralCode((q.get('ref')||'').trim().toUpperCase());const invitedRoom=(q.get('room')||'').trim().toUpperCase();if(/^[A-Z0-9]{16}$/.test(invitedRoom)){setRoom(invitedRoom);setRoomIntent('join');setMode('room');setCount(1);setModal('join');}if(q.has('room')){const clean=new URL(location.href);clean.searchParams.delete('room');history.replaceState(history.state,'',clean.pathname+clean.search+clean.hash);}if(!config.enabled||!config.url||!config.publishableKey){setAuthReady(true);return;}const client=createClient(config.url,config.publishableKey,{auth:{detectSessionInUrl:true}});socialClient.current=client;setSocialReady(true);setFacebookReady(!!config.facebookEnabled);setStagingEmailEnabled(!!config.stagingEmailEnabled);const {data}=client.auth.onAuthStateChange((event,session)=>{socialToken.current=session?.access_token||'';if(active)setAccessToken(socialToken.current);if(event!=='INITIAL_SESSION')queueMicrotask(()=>{if(active)void refreshFromEffect(true);});});unsubscribe=()=>data.subscription.unsubscribe();const session=await client.auth.getSession();socialToken.current=session.data.session?.access_token||'';if(active)setAccessToken(socialToken.current);if(active)setAuthReady(true);}).catch(()=>{if(active)setAuthReady(true);});return()=>{active=false;unsubscribe?.();};},[]);
 useEffect(()=>{let stopped=false;let pollTimer=0;const poll=async()=>{if(stopped)return;if(document.visibilityState==='visible')await refreshFromEffect();if(stopped)return;const context=pollingContext.current;const delay=context.adminApp?15000:context.roundStatus==='waiting'?4000:context.roundStatus==='playing'?20000:context.screen==='home'?15000:20000;pollTimer=window.setTimeout(poll,delay);};if(authReady)void poll();const t=setInterval(()=>{if(document.visibilityState!=='visible')return;const context=pollingContext.current;if(context.roundStatus==='playing')return;const interval=context.roundStatus==='waiting'||context.modal==='spin'||context.screen==='events'?1000:context.modal==='tasks'?30000:60000;const time=Date.now();setNow(previous=>Math.floor(previous/interval)===Math.floor(time/interval)?previous:time);},1000);return()=>{stopped=true;clearTimeout(pollTimer);clearInterval(t);};},[authReady]);
 useEffect(()=>{if(authReady&&(screen==='profile'||modal==='tasks'))void refreshFromEffect(true);},[screen,modal,authReady]);
 useEffect(()=>{let lock:WakeLockSentinel|null=null,stopped=false;const acquire=async()=>{if(stopped||document.visibilityState!=='visible'||!('wakeLock' in navigator)||lock)return;try{const next=await navigator.wakeLock.request('screen');if(stopped){await next.release();return;}lock=next;next.addEventListener('release',()=>{if(lock===next)lock=null;});}catch{/* The device or browser may deny a wake lock. */}};const visible=()=>{if(document.visibilityState==='visible'){void acquire();void refreshFromEffect(true);}};void acquire();document.addEventListener('visibilitychange',visible);return()=>{stopped=true;document.removeEventListener('visibilitychange',visible);void lock?.release();};},[]);
  useEffect(()=>{if(modal!=='join'||!joiningPrivateRoom||!/^[A-Z0-9]{16}$/.test(room.trim()))return;let cancelled=false;const timer=window.setTimeout(async()=>{setRoomPreview({loading:true});try{const response=await fetch('/api/room?code='+encodeURIComponent(room.trim()));const result=await gameResponse(response) as {room?:RoomPreview;error?:string};if(!cancelled)setRoomPreview(response.ok?(result.room||null):{error:result.error||'Room unavailable.'});}catch{if(!cancelled)setRoomPreview({error:'Could not check this room. Please try again.'});}},250);return()=>{cancelled=true;clearTimeout(timer);};},[modal,room,joiningPrivateRoom]);
  const matchedLimit=matchedRoom?.limit;
  if(room&&matchedLimit&&count>matchedLimit)setCount(matchedLimit);
 useEffect(()=>{if(!('speechSynthesis'in window))return;const load=()=>setVoices(speechSynthesis.getVoices());speechSynthesis.addEventListener('voiceschanged',load);const frame=requestAnimationFrame(load);return()=>{cancelAnimationFrame(frame);speechSynthesis.removeEventListener('voiceschanged',load);};},[]);
 useEffect(()=>{const cards=document.querySelectorAll<HTMLButtonElement>('.mode-card');const card=cards[1];if(!card)return;const title=card.querySelector('h3');if(title)title.textContent='Play with powers';card.setAttribute('aria-label','Play with powers');cards[2]?.setAttribute('aria-label','Events');cards[3]?.setAttribute('aria-label','Play in rooms');const start=(event:MouseEvent)=>{event.preventDefault();event.stopImmediatePropagation();setMode('power');setRoom('');setCount(1);setModal(p?'join':'login');};card.addEventListener('click',start,true);return()=>card.removeEventListener('click',start,true);},[p]);

 useLayoutEffect(()=>{if(r?.status!=='playing'||!r.starts)return;const ball=document.querySelector<HTMLElement>('.number-ball');const shownCount=r.called?.length||0;let frame=0,lastPaint=0;const paint=()=>{if(ball)ball.style.setProperty('--call-progress',`${r.claimPaused?0:callProgress(r.starts,shownCount,estimatedServerNow(),r.callLimit)}%`);};paint();const update=(timestamp:number)=>{if(document.visibilityState==='visible'&&timestamp-lastPaint>=50){paint();lastPaint=timestamp;}frame=requestAnimationFrame(update);};frame=requestAnimationFrame(update);return()=>cancelAnimationFrame(frame);},[r?.id,r?.status,r?.starts,r?.called?.length,r?.callLimit,r?.claimPaused]);
 useEffect(()=>{
  if(!r?.starts||!['waiting','playing'].includes(r.status))return;
  let stopped=false,timer=0;
  const roundId=r.id,shown=r.called?.length||0;
  const nextCallAt=r.status==='waiting'?r.starts:shown<(r.callLimit??90)?r.starts+(shown+1)*4500:Infinity;
  const schedule=()=>{
   if(stopped)return;
   const until=nextCallAt-estimatedServerNow();
   const delay=r.claimPaused?180:until>0?Math.min(850,Math.max(35,until)):180;
   timer=window.setTimeout(check,document.visibilityState==='visible'?delay:1200);
  };
  const check=async()=>{
   if(stopped)return;
   const result=await refreshCallFromEffect(roundId);
   if(stopped||result?.status==='finished'||result?.status==='playing'&&(r.status==='waiting'||result.called.length>shown))return;
   schedule();
  };
  schedule();
  return()=>{stopped=true;clearTimeout(timer);};
 },[r?.id,r?.status,r?.starts,r?.called?.length,r?.callLimit,r?.claimPaused]);
 function speakNumber(number:number){callerAudio.current?.pause();if('speechSynthesis'in window)speechSynthesis.cancel();if(document.visibilityState!=='visible'||voice==='off')return;if(voice==='original'){const clip=new Audio(`/caller-voice/original/${number}.wav`);clip.preload='auto';callerAudio.current=clip;void clip.play().catch(()=>{if(callerAudio.current===clip&&document.visibilityState==='visible')nativeSpeak(number,'clear');});return;}nativeSpeak(number,voice);}
 function nativeSpeak(number:number,packId:VoicePackId){if(document.visibilityState!=='visible'||!('speechSynthesis'in window))return;const pack=voicePacks.find(item=>item.id===packId)||voicePacks[1];const native=exactVoice(voices,packId);const selected=native||chooseVoice(voices,'indian');const language=native?packId:'indian';const utterance=new SpeechSynthesisUtterance(callText(number,language));utterance.voice=selected||null;utterance.lang=selected?.lang||pack.lang;utterance.rate=pack.rate;utterance.pitch=pack.pitch;utterance.volume=pack.volume;speechSynthesis.cancel();speechSynthesis.speak(utterance);}
 const speakFromEffect=useEffectEvent((number:number)=>speakNumber(number));
 useEffect(()=>{const stopCaller=()=>{callerAudio.current?.pause();callerAudio.current=null;if('speechSynthesis'in window)speechSynthesis.cancel();};const onVisibility=()=>{if(document.visibilityState!=='visible')stopCaller();};document.addEventListener('visibilitychange',onVisibility);window.addEventListener('pagehide',stopCaller);return()=>{document.removeEventListener('visibilitychange',onVisibility);window.removeEventListener('pagehide',stopCaller);};},[]);
 useEffect(()=>{const number=r?.called?.at(-1);if(r?.status!=='playing'||!number)return;const key=r.id+number;if(lastSpoken.current===key)return;lastSpoken.current=key;speakFromEffect(number);},[r?.id,r?.status,r?.called,voice,voices]);
 const hasPlayer=!!p,roundStatus=r?.status;
 useEffect(()=>{
  let active=true;
  const shouldPlay=music&&hasPlayer&&!roundStatus&&!spinAudioActive;
  const stop=()=>{
   ++musicGeneration.current;
   musicStarting.current=false;
   const ctx=musicContext.current,source=musicSource.current;
   if(source&&ctx){
    musicOffset.current=(musicOffset.current+Math.max(0,ctx.currentTime-musicStartedAt.current))%(musicBuffer.current?.duration||150);
    source.onended=null;
    try{source.stop();}catch{}
    source.disconnect();
    musicSource.current=null;
   }
   if(ctx?.state==='running')void ctx.suspend().catch(()=>{});
   if('mediaSession'in navigator){navigator.mediaSession.playbackState='none';navigator.mediaSession.metadata=null;}
  };
  const start=async()=>{
   if(!shouldPlay||document.visibilityState!=='visible'||!document.hasFocus()){stop();return;}
   if(musicSource.current||musicStarting.current)return;
   musicStarting.current=true;
   const generation=++musicGeneration.current;
   try{
    const ctx=musicContext.current??new AudioContext();musicContext.current=ctx;
    musicLoading.current??=fetch('/lobby-music.mpeg').then(response=>{if(!response.ok)throw Error('Music unavailable');return response.arrayBuffer();}).then(bytes=>ctx.decodeAudioData(bytes));
    const buffer=musicBuffer.current??await musicLoading.current;musicBuffer.current=buffer;
    if(!active||generation!==musicGeneration.current||document.visibilityState!=='visible'||!document.hasFocus())return;
    await ctx.resume();
    if(!active||generation!==musicGeneration.current||document.visibilityState!=='visible'||!document.hasFocus()||musicSource.current)return;
    const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;source.loop=true;gain.gain.value=.42;source.connect(gain).connect(ctx.destination);
    musicStartedAt.current=ctx.currentTime;
    musicSource.current=source;
    source.start(0,musicOffset.current%buffer.duration);
   }catch{musicLoading.current=null;}
   finally{if(generation===musicGeneration.current)musicStarting.current=false;}
  };
  if(r?.status==='playing'||r?.status==='finished')musicOffset.current=0;
  void start();
  const onFocus=()=>void start();
  document.addEventListener('visibilitychange',onFocus);
  window.addEventListener('focus',onFocus);
  window.addEventListener('blur',stop);
  window.addEventListener('pagehide',stop);
  window.addEventListener('pointerdown',onFocus,{once:true});
  return()=>{active=false;stop();document.removeEventListener('visibilitychange',onFocus);window.removeEventListener('focus',onFocus);window.removeEventListener('blur',stop);window.removeEventListener('pagehide',stop);window.removeEventListener('pointerdown',onFocus);};
 },[music,hasPlayer,roundStatus,r?.status,spinAudioActive]);
 useEffect(()=>()=>{const source=musicSource.current;if(source){try{source.stop();}catch{}source.disconnect();musicSource.current=null;}void musicContext.current?.close();musicContext.current=null;},[]);
 useEffect(()=>()=>{callerAudio.current?.pause();callerAudio.current=null;},[]);
 function spinTone(frequency:number,length:number,volume:number,at?:number){
  if(!music||!spinOpen.current||document.visibilityState!=='visible')return;
  const context=spinSound.current;
  if(!context||context.state!=='running')return;
  const start=Math.max(context.currentTime,at??context.currentTime);
  const oscillator=context.createOscillator(),gain=context.createGain();
  oscillator.type='triangle';oscillator.frequency.setValueAtTime(frequency,start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(90,frequency*.58),start+length);
  gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(volume,start+.004);
  gain.gain.exponentialRampToValueAtTime(.0001,start+length);
  oscillator.connect(gain).connect(context.destination);oscillator.start(start);oscillator.stop(start+length+.01);
 }
 function finishSpin(){
  if(!spinOpen.current)return;
  if(spinTimeout.current)clearTimeout(spinTimeout.current);
  setSpinAnimating(false);setSpinRevealed(true);setSpinCelebrating(spinRewarded.current);
  if(!spinRewarded.current){
   spinTone(320,.18,.09);
   if(spinResumeTimer.current)clearTimeout(spinResumeTimer.current);
   spinResumeTimer.current=setTimeout(()=>setSpinAudioActive(false),music?210:0);
  }
 }
 const spinToneFromEffect=useEffectEvent((frequency:number,duration:number,volume:number,start?:number)=>spinTone(frequency,duration,volume,start));
 useEffect(()=>{
  if(modal!=='spin'||!spinCelebrating||!music)return;
  const play=()=>{
   const context=spinSound.current;
   if(!context)return;
   const start=context.currentTime;
   spinToneFromEffect(740,.3,.11,start);
   spinToneFromEffect(1110,.38,.08,start+.08);
  };
  play();
  const timer=setInterval(play,4400);
  return()=>clearInterval(timer);
 },[modal,spinCelebrating,music]);

 function startSpin(prizeIndex:number,rewarded:boolean){
  if(!spinOpen.current){setSpinAnimating(false);setSpinRevealed(true);return;}
  spinRewarded.current=rewarded;
  setSpinTarget(2160+360-36*prizeIndex);
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)spinTimeout.current=setTimeout(finishSpin,50);
 }
 useEffect(()=>{
  if(!spinAnimating||!spinTarget||modal!=='spin')return;
  let frame=0,previous:number|null=null,unwrapped=54,lastSector=Math.floor((54+18)/36);
  const follow=()=>{
   const wheel=spinWheel.current;
   if(wheel&&document.visibilityState==='visible'){
    const transform=getComputedStyle(wheel).transform;
    if(transform&&transform!=='none'){
     const matrix=new DOMMatrixReadOnly(transform),angle=(Math.atan2(matrix.b,matrix.a)*180/Math.PI+360)%360;
     if(previous!==null){let delta=angle-previous;if(delta>180)delta-=360;if(delta< -180)delta+=360;unwrapped+=delta;
      const sector=Math.floor((unwrapped+18)/36);
      if(sector>lastSector){for(let i=0;i<Math.min(3,sector-lastSector);i++)spinToneFromEffect(1120,.034,.095);lastSector=sector;}
     }previous=angle;
    }
   }
   frame=requestAnimationFrame(follow);
  };
  frame=requestAnimationFrame(follow);
  return()=>cancelAnimationFrame(frame);
 },[spinAnimating,spinTarget,modal,music]);
 function adminNavigate(id:string,scope='all'){setScreen(id);setAdminPlayerFilter(id==='players'?scope:'all');setAdminHistoryMode(id==='matches'?(scope as 'all'|'regular'|'event'|'live'|'completed-today'):'all');setAdminEventScope(id==='events'&&scope==='upcoming'?'upcoming':'all');adminScopeRef.current=id==='players'?'players-'+scope:id==='matches'?'matches-'+scope:'';setAdminSearch('');adminSearchRef.current='';if(adminSearchTimer.current!==undefined){clearTimeout(adminSearchTimer.current);adminSearchTimer.current=undefined;}window.scrollTo({top:0});void refresh(true);}
 function adminPlayerScope(filter:string){setAdminPlayerFilter(filter);adminScopeRef.current='players-'+filter;void refresh(true);}
 function adminMatchScope(filter:'all'|'regular'|'event'|'live'|'completed-today'){setAdminHistoryMode(filter);adminScopeRef.current='matches-'+filter;void refresh(true);}
 function adminQuery(value:string){setAdminSearch(value);adminSearchRef.current=value;if(adminSearchTimer.current!==undefined)clearTimeout(adminSearchTimer.current);adminSearchTimer.current=window.setTimeout(()=>{adminSearchTimer.current=undefined;void refresh(true)},280);}
 function act(a:GameAction & {action:'adminPlayerHistory'}):Promise<StoredMatchEntry[]|boolean>;
 function act(a:GameAction):Promise<boolean>;
 async function act(a:GameAction){if(mutating.current||(a.action!=='claim'&&(savingMarks.current||markQueue.current.length)))return false;mutating.current=true;setBusy(true);setError('');++requestSeq.current;try{const {response:resp,started,finished}=await timedGameFetch('/api/game',{method:'POST',headers:{'Content-Type':'application/json',...(adminApp?{'X-Housee-App':'admin'}:{}),...(socialToken.current?{Authorization:`Bearer ${socialToken.current}`}:{})},body:JSON.stringify(a)});const d=await gameResponse(resp) as GameData;if(d.adminRedirect&&!adminApp){location.replace('/admin');return false;}if(d.error)throw Error(d.error);if(a.action==='adminPlayerHistory')return d.history;syncServerTime(d.serverNow,started.wall,d.requestReceivedAt,'game',finished.wall,finished.monotonic);setData((previous)=>keepLatestCall(mergeFastRound(d,previous),previous));if(a.action==='spin'){const prizeIndex=Math.max(0,spinPrizes.findIndex(([key])=>key===d.player?.lastSpinPrize));startSpin(prizeIndex,d.player?.lastSpinPrize!=='no-reward');}if(['profile','join','return','leave'].includes(a.action))setModal(a.action==='profile'&&room&&screen!=='edit-profile'?'join':'');if(['return','leave'].includes(a.action)){setScreen('home');}return true;}catch(e){if(a.action==='join'&&a.room){try{const response=await fetch('/api/game',{headers:socialToken.current?{Authorization:`Bearer ${socialToken.current}`}:{}});if(response.ok){const recovered=await gameResponse(response) as GameData;if(recovered.round?.id===String(a.room).trim().toUpperCase()&&recovered.round.tickets?.length){setData(recovered);setModal('');return true;}}}catch{/* Keep the original join error if recovery also fails. */}}setError((e as Error).message);return false;}finally{mutating.current=false;setBusy(false);if(urgentRefresh.current){urgentRefresh.current=false;void refresh(true);}}}
 function mark(ticketId:string,number:number){if(busy||claiming.current||!r||r.status!=='playing')return;const action={round:r.id,ticket:ticketId,number};const markedAt=requestTimestamp().wall;const key=`${ticketId}:${number}`,ticket=r.tickets.find((entry:Ticket)=>entry.id===ticketId);if(!ticket)return;const selected=markDesired.current.has(key)?markDesired.current.get(key)!:ticket.marks.includes(number);markDesired.current.set(key,!selected);markQueue.current.push(action);setError('');setData((current)=>{if(current?.round?.id!==action.round)return current;const before=current.round.tickets as Ticket[];const nextTickets=before.map((entry:Ticket)=>entry.id!==ticketId?entry:{...entry,marks:entry.marks.includes(number)?entry.marks.filter(n=>n!==number):[...entry.marks,number]});const calledSet=new Set<number>(current.round.called||[]);const validCount=(entry:Ticket)=>entry.cells.flat().filter(n=>n!==null&&entry.marks.includes(n)&&(calledSet.has(n)||entry.powers.includes(n))).length;const oldCleared=Math.max(0,...before.filter(entry=>!entry.disqualified).map(validCount));const cleared=Math.max(0,...nextTickets.filter((entry:Ticket)=>!entry.disqualified).map(validCount));let progressNotice=current.round.progressNotice;if(cleared>oldCleared&&calledSet.has(number)){const stage=(value:number)=>value>=14?3:value>=13?2:value>=12?1:0;if(!progressNotice||stage(cleared)>=stage(progressNotice.cleared))progressNotice={id:p?.id||'',name:p?.name||'Player',cleared,at:markedAt};}return{...current,round:{...current.round,tickets:nextTickets,progressNotice}};});if(markFlushTimer.current===null)markFlushTimer.current=window.setTimeout(()=>{markFlushTimer.current=null;void saveMarks();},55);}
  async function saveMarks(){if(savingMarks.current||claiming.current)return;savingMarks.current=true;try{while(markQueue.current.length&&!claiming.current){const batch=markQueue.current.splice(0,45);const sequence=requestSeq.current;const {response,started,finished}=await timedGameFetch('/api/game',{method:'POST',headers:{'Content-Type':'application/json',...(socialToken.current?{Authorization:`Bearer ${socialToken.current}`}:{})},body:JSON.stringify({action:'marks',round:batch[0].round,changes:batch.map(({ticket,number})=>({ticket,number}))})});const result=await gameResponse(response) as GameData;if(result.error)throw Error(result.error);syncServerTime(result.serverNow,started.wall,result.requestReceivedAt,'game',finished.wall,finished.monotonic);if(claiming.current||sequence!==requestSeq.current)continue;if(!markQueue.current.length){markDesired.current.clear();++requestSeq.current;setData((previous)=>keepLatestCall(mergeFastRound(result,previous),previous));}else setData((previous)=>keepLatestCall(overlayPendingMarks(mergeFastRound(result,previous)),previous));}}catch(e){markQueue.current=[];markDesired.current.clear();++requestSeq.current;setError((e as Error).message);urgentRefresh.current=true;}finally{savingMarks.current=false;if(!markQueue.current.length&&!claiming.current)markDesired.current.clear();if(urgentRefresh.current){urgentRefresh.current=false;void refresh(true);}}}
 async function claimTicket(ticketId:string){if(claiming.current||!r)return;claiming.current=true;setClaimPending(ticketId);callerAudio.current?.pause();if('speechSynthesis'in window)speechSynthesis.cancel();try{const current=r.tickets.find((ticket:Ticket)=>ticket.id===ticketId);if(!current)return;const marks=new Set<number>(current.marks);for(const [key,selected] of markDesired.current){if(!key.startsWith(ticketId+':'))continue;const number=Number(key.slice(ticketId.length+1));if(selected)marks.add(number);else marks.delete(number);}if(markFlushTimer.current!==null){clearTimeout(markFlushTimer.current);markFlushTimer.current=null;}const accepted=await act({action:'claim',round:r.id,ticket:ticketId,marks:[...marks]});if(accepted){markQueue.current=markQueue.current.filter(change=>change.ticket!==ticketId);for(const key of markDesired.current.keys())if(key.startsWith(ticketId+':'))markDesired.current.delete(key);}}finally{claiming.current=false;setClaimPending(null);if(markQueue.current.length)void saveMarks();else if(!savingMarks.current){markDesired.current.clear();}void refreshCall(r.id);if(urgentRefresh.current){urgentRefresh.current=false;void refresh(true);}}}
 async function signInStaging(){if(!stagingEmailEnabled||!socialClient.current)return;setError('');const {error}=await socialClient.current.auth.signInWithPassword({email:testEmail,password:testPassword});setTestPassword('');if(error)setError(error.message);else {setModal('');void refresh(true);}}
 async function signInSocial(provider:'facebook'|'google'){const client=socialClient.current;if(!client){setError('Sign-in is not ready yet.');return;}setError('');if(adminApp&&data&&!data.admin&&!data.signedOut){await client.auth.signOut();socialToken.current='';setAccessToken('');}const redirect=new URL(adminApp?'/admin':'/',location.origin);if(!adminApp&&location.pathname==='/')redirect.search=location.search;if(!adminApp&&joiningPrivateRoom&&/^[A-Z0-9]{16}$/.test(room.trim()))redirect.searchParams.set('room',room.trim());const {error}=await client.auth.signInWithOAuth({provider,options:{redirectTo:redirect.href,...(adminApp&&provider==='google'?{queryParams:{prompt:'select_account'}}:{})}});if(error)setError(error.message);}
 async function signOutSocial(){await socialClient.current?.auth.signOut();socialToken.current='';setAccessToken('');setData(signedOutData);setScreen('home');}
 async function copy(text:string){try{await navigator.clipboard.writeText(text);setNotice('Copied to clipboard');}catch{setNotice(text);}setTimeout(()=>setNotice(''),5000);}
 async function shareReferral(code:string){
  const url=new URL('/',location.origin);
  url.searchParams.set('ref',code);
  if(navigator.share){
   try{
    await navigator.share({title:'Magical Housee',text:'Join me for a game of HOUSEE on Magical Housee!',url:url.href});
    return;
   }catch(error){
    if((error as DOMException).name==='AbortError')return;
   }
  }
  await copy(url.href);
 }
 function roomAppLink(id:string){const url=new URL('/?room='+encodeURIComponent(id),location.origin).toString();return 'intent://'+location.host+'/?room='+encodeURIComponent(id)+'#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;S.browser_fallback_url='+encodeURIComponent(url)+';end';}
 async function shareRoom(id:string){const url=new URL('/?room='+encodeURIComponent(id),location.origin).toString();const text='Join my Magical Housee room! Game ID: '+id; if(navigator.share){try{await navigator.share({title:'Magical Housee room',text,url});return;}catch(error){if((error as DOMException).name==='AbortError')return;}}setShareRoomId(id);}

 function choose(m:string){setMode(m);setRoom('');setRoomPreview(null);setRoomIntent('create');setCount(1);setError('');setModal(m.startsWith('room')||p?'join':'login');}
 function ticket(t:Ticket,index=0,readOnly=false){if(!r)return null;const maxPowers=1;const live=!readOnly&&r.status==='playing';const modern=live||readOnly;const marks=t.marks.length;const validMarks=t.cells.flat().filter(n=>n!==null&&t.marks.includes(n)&&(r.called.includes(n)||t.powers.includes(n))).length;return <article className={'ticket '+(t.disqualified?'disqualified':'')+(modern?' live-ticket':'')+(live&&validMarks===14&&!t.disqualified?' live-ticket-near':'')} key={t.id}><div className="ticket-head"><span>{!modern&&<TicketIcon size={16}/>} {index>=0?'TICKET '+String(index+1).padStart(2,'0'):'WINNING TICKET'}</span>{modern&&<div className="live-ticket-progress" role="progressbar" aria-label={(index>=0?"Ticket "+(index+1):"Winning ticket")+" marked numbers"} aria-valuemin={0} aria-valuemax={15} aria-valuenow={Math.min(15,marks)}><i style={{width:Math.min(100,marks/15*100)+"%"}}/></div>}<span>{t.disqualified?'Disqualified':`${t.marks.length} / 15 marked`}</span></div><div className="ticket-grid">{t.cells.flat().map((n,i)=><button key={i} disabled={!n||readOnly||t.disqualified} className={n?(t.marks.includes(n)?'marked':''):'blank'} aria-label={n?`${n}, ${t.marks.includes(n)?'marked':'unmarked'}`:'empty'} onClick={()=>mark(t.id,n!)}>{n&&<>{t.marks.includes(n)&&<Star className="mark-star" fill="currentColor" aria-hidden="true"/>}<span>{n}</span></>}</button>)}</div>{t.disqualified&&<p className="history-disqualification"><b>Disqualified:</b> {t.disqualificationReason||'The claim was rejected. The specific reason was not recorded for this older round.'}</p>}{!readOnly&&<div className="ticket-actions"><button className="gold small" disabled={busy||claimPending!==null||t.disqualified} onClick={()=>void claimTicket(t.id)}>{claimPending===t.id?"Checking ticket…":"MAGICAL HOUSEE!"}</button>{(r.mode.includes('power')||(r.mode==='event'&&data?.events?.find((e:EventEntry)=>e.id===r.eventId)?.mode==='power'))&&<button className="outline small" disabled={busy||t.disqualified||t.powers.length>=maxPowers} onClick={()=>act({action:'power',round:r.id,ticket:t.id})}><Sparkles size={16}/>{t.powers.length>=maxPowers?'Power used':'Free power'}</button>}</div>}</article>;}
 const returnFromEffect=useEffectEvent((action:GameAction)=>act(action));
 useEffect(()=>{
  if(adminApp||!r?.id||r.status!=='waiting'||!r.mode.startsWith('room'))return;
  let stopped=false,timer=0;const roundId=r.id;const controller=new AbortController();
  const schedule=()=>{if(!stopped)timer=window.setTimeout(poll,900);};
  const poll=async()=>{if(stopped)return;if(document.visibilityState!=='visible'||!socialToken.current||mutating.current){schedule();return;}
   try{const {response,finished}=await timedGameFetch('/api/lobby?round='+encodeURIComponent(roundId),{headers:{Authorization:'Bearer '+socialToken.current},cache:'no-store',signal:controller.signal});if(stopped)return;if(response.status===404){void refreshFromEffect(true);schedule();return;}if(response.ok){const snapshot=await gameResponse(response) as LobbySnapshot;if(stopped||snapshot.round!==roundId)return;if(snapshot.removed){showRoomRemoval(snapshot.removed,finished.wall);setData((old)=>old?.round?.id===roundId?{...old,round:null}:old);void refreshFromEffect(true);return;}if(snapshot.status!=='waiting'){void refreshFromEffect(true);return;}if(snapshot.memberIds?.slice().sort().join('|')!==lobbyMemberIds.current)void refreshFromEffect(true);setData((old)=>{if(old?.round?.id!==roundId||old.round.status!=='waiting'||(old.round.roomSignalSeq||0)>snapshot.roomSignalSeq)return old;const prior=old.round;if(prior.roomSignalSeq===snapshot.roomSignalSeq&&prior.host===snapshot.host&&JSON.stringify(prior.roomReady||{})===JSON.stringify(snapshot.roomReady))return old;return{...old,round:{...prior,host:snapshot.host,roomReady:snapshot.roomReady,roomSignals:snapshot.roomSignals,roomSignalSeq:snapshot.roomSignalSeq}};});}}catch{/* Full game poll remains the fallback. */}schedule();};
  void poll();return()=>{stopped=true;clearTimeout(timer);controller.abort();};
 },[adminApp,r?.id,r?.status,r?.mode]);
 useEffect(()=>{
  const root={magicalHousee:true,screen:'home',modal:'',round:null};
  if(!history.state?.magicalHousee)history.replaceState(root,'');
  history.pushState(root,'');
  const onBack=(event:PopStateEvent)=>{
   const current=navRef.current;
   const target=event.state?.magicalHousee?event.state:root;
   if(current.modal){setModal(target.modal||'');setScreen(target.screen||'home');return;}
   if(current.round){
    const round=current.round;
    const canReturn=round.status==='finished'||round.status==='playing'&&round.tickets?.length&&round.tickets.every((ticket:Ticket)=>ticket.disqualified);
    if(canReturn){
     history.replaceState(root,'');
     void returnFromEffect({action:'return',round:round.id}).then(ok=>{if(!ok)history.pushState({...root,screen:current.screen,round:round.id},'');});
    }else{
     history.pushState({...root,screen:current.screen,round:round.id},'');
     setNotice(round.status==='waiting'?'Your ticket is saved. Stay here or refresh to resume this room.':'Your round is still in progress. Finish the round before returning home.');
    }
    return;
   }
   setScreen(target.screen||'home');setModal(target.modal||'');
   if(target.screen==='home'&&!target.modal&&current.screen==='home')history.pushState(root,'');
  };
  window.addEventListener('popstate',onBack);
  return()=>window.removeEventListener('popstate',onBack);
 },[]);
 const profileButton=<button className="profile-button" aria-label={p?`Profile: ${p.name}`:"Guest profile, sign in"} onClick={()=>p?setScreen(screen==='profile'?'home':'profile'):setModal('login')}><span className="avatar"><PlayerAvatar value={p?.avatar}/></span><span>{p?.name||'Guest player'}</span></button>;
 const pool=r?.mode==='event'&&r.prizeCoins!==undefined?r.prizeCoins:r?.members?.reduce((sum:number,m:RoundMember)=>sum+m.count*r.price,0)||0;
 const isGame=r&&!adminApp;
 const singleHome=!adminApp&&!isGame&&screen==='home';
 const sharedPlayerHeader=!adminApp&&!(isGame&&r.status==='playing');
 useLayoutEffect(()=>{if(!isGame||r.status!=='playing'||!board)return;const content=document.querySelector<HTMLElement>('.player-app .main>main');if(content)content.scrollTop=0;},[isGame,r?.id,r?.status,board]);
 useLayoutEffect(()=>{
  if(!singleHome)return;
  const home=document.querySelector<HTMLElement>('.single-home');
  if(!home)return;
  const viewport=window.visualViewport;
  const fit=()=>{
   const height=Math.floor(Math.min(window.innerHeight,document.documentElement.clientHeight||window.innerHeight,viewport?.height||window.innerHeight));
   if(height>0)home.style.setProperty('--home-visible-height',height+'px');
  };
  fit();
  window.addEventListener('resize',fit);
  viewport?.addEventListener('resize',fit);
  window.addEventListener('pageshow',fit);
  return()=>{window.removeEventListener('resize',fit);viewport?.removeEventListener('resize',fit);window.removeEventListener('pageshow',fit);home.style.removeProperty('--home-visible-height');};
 },[singleHome]);
 if(!adminApp&&!isGame&&screen==='edit-profile'&&p)return <main className="mh-profile-page"><EditPlayerProfile player={p} token={accessToken} busy={busy} onLogout={signOutSocial} onCancel={()=>{setError('');setScreen('profile')}} onSave={async values=>{const saved=await act({action:'profile',...values});if(saved){setScreen('profile');setNotice('Profile updated successfully.')}return !!saved}}/>{error&&<p role="alert" className="form-error">{error}</p>}</main>;
 if(adminApp&&!data?.admin)return <main className="admin-gate"><button className="gold" disabled={!socialReady} onClick={()=>void signInSocial('google')}>Continue with Google</button>{data&&!data.signedOut&&<p role="alert">Only the admin can log in.</p>}{error&&<p role="alert">{error}</p>}</main>;
 return <div className={'app '+(adminApp?'admin-app':'player-app')+(singleHome?' single-home':'')+(sharedPlayerHeader?' shared-player-header':'')}>{showOpening&&!r&&<OpeningCurtain/>}{!adminApp&&!isGame&&screen==='home'&&<FallingCoins/>}<aside className="sidebar">{adminApp?null:isGame&&r.status==='playing'?null:isGame?<div className="brand"><Logo/></div>:<Link href="/" className="brand" prefetch={false}><Logo/></Link>}<p className="nav-label">{adminApp?'CONTROL ROOM':'LET’S PLAY'}</p><nav>{(adminApp?[['home',Shield,'Overview'],['players',Users,'Players'],['matches',History,'Matches'],['events',CalendarDays,'Events'],['reports',Download,'Reports']] as const:[['home',House,'Game lobby'],['events',Trophy,'Events'],['profile',History,'My history']] as const).map(([id,Icon,title])=><button key={id} aria-label={title} className={screen===id?'active':''} onClick={()=>setScreen(id)}><Icon size={19}/>{title}</button>)}</nav><div className="side-bottom"><div className="coin-note"><Sparkles size={19}/><p>A little luck.<br/><b>A lot of magic.</b></p></div>{adminApp&&<Link href="/" prefetch={false}><Shield size={16}/>Player app</Link>}</div></aside><div className="main">{adminApp?<header className="admin-header">
 <button type="button" className="outline small admin-header-logout" onClick={()=>void signOutSocial()}>Log out</button>
 <div className="admin-header-profile"><span className="avatar" aria-hidden="true"><PlayerAvatar value={p?.avatar}/></span><span>{p?.name||'Admin profile'}</span></div>
 <NextImage unoptimized width={1223} height={1286} className="admin-header-logo" src="/magical-housee-logo-gold.png" alt="Magical Housee"/>
 </header>:<header className={isGame&&r.status==='playing'?'round-header live-round-header':sharedPlayerHeader?'single-home-header':''}>{sharedPlayerHeader&&profileButton}<div className="breadcrumb">MAGICAL HOUSEE <span>/</span> {adminApp?'ADMIN PANEL':isGame?'THE GAME ROOM':'PLAYER LOUNGE'}</div><div className="header-tools">{isGame&&r.status==='playing'?<><div className="header-caller"><div className="number-ball header-number-ball" aria-label={'Just called '+(r.called.at(-1)??'waiting')}>{r.called.at(-1)??'–'}</div><div className="header-recent" aria-label="Last called numbers"><small>LAST CALLED</small><div>{r.called.slice(-5,-1).reverse().map((n:number)=><span key={n}>{n}</span>)}</div></div></div><div className="live-round-notice" role="status" aria-live="polite">{r.progressNotice?<><span>{r.progressNotice.name}</span><strong>{r.progressNotice.cleared>=12?'left with '+(15-r.progressNotice.cleared)+' '+(r.progressNotice.cleared===14?'number':'numbers'):'cleared '+r.progressNotice.cleared+' '+(r.progressNotice.cleared===1?'number':'numbers')}</strong></>:<span>Follow the caller</span>}</div><div className="live-voice-controls"><div className="live-voice-row"><label className="live-language-select"><select aria-label="Caller language" value={voice} onChange={e=>{const chosen=e.target.value as VoicePackId;setVoice(chosen);localStorage.setItem('magical-housee-caller-pack-v3',chosen);callerAudio.current?.pause();if('speechSynthesis'in window)speechSynthesis.cancel();}}>{voicePacks.map(pack=><option key={pack.id} value={pack.id}>{pack.label}</option>)}</select></label><button type="button" className="outline small" aria-label={voice==='off'?'Turn caller on':'Mute caller'} onClick={()=>{const next=voice==='off'?'original':'off';setVoice(next);localStorage.setItem('magical-housee-caller-pack-v3',next);callerAudio.current?.pause();if('speechSynthesis'in window)speechSynthesis.cancel();}}>{voice==='off'?<Volume2 size={18}/>:<VolumeX size={18}/>}</button></div>{voice!=='off'&&voice!=='original'&&!exactVoice(voices,voice)&&<small className="voice-availability">{voice==='indian'?'An Indian English voice is unavailable in this browser; its default voice will be used.':'This browser does not provide that language voice; Indian English is used when available.'}</small>}</div><div className="live-ticket-toolbar"><h2>Your lucky tickets ({r.tickets.length})</h2><button type="button" className="live-chart-button" aria-expanded={board} onClick={()=>{setBoard(!board);setRoundInfo(false);}}><ChartNoAxesColumnIncreasing size={16}/><span>{board?'Hide chart':'Number chart'}</span></button><button type="button" className="live-info-button" aria-label="Game instructions" aria-expanded={roundInfo} onClick={()=>{setRoundInfo(!roundInfo);}}><Info size={22}/></button></div>{board&&<section className="live-fixed-number-chart" aria-label="Remaining numbers chart"><div className="live-number-chart-label"><span>REMAINING NUMBERS</span><div className="live-chart-label-actions"><small>{90-r.called.length} left</small><button type="button" aria-label="Hide number chart" onClick={()=>setBoard(false)}>Hide chart</button></div></div><div className="live-number-chart-grid" role="group" aria-label="Numbers 1 to 90 in order">{Array.from({length:90},(_,i)=>{const n=i+1,called=r.called.includes(n);return <span key={n} className={called?'called':'remaining'} aria-label={n+(called?', called':', remaining')}>{n}</span>})}</div></section>}</>:<><button type="button" className="header-balance" aria-label="View Game Coin history" onClick={()=>setModal(p?"coins":"login")}><span className="header-wallet-coin" aria-hidden="true"/><b>{(p?.coins||0).toLocaleString()}</b><span>+</span></button><button type="button" className="online online-players-trigger" aria-haspopup="dialog" onClick={()=>setModal(socialToken.current?'online':'login')}><span className={`header-online-icon${data?.online?" active":""}`} aria-hidden="true"><Users size={19}/></span>{data?.online||0} online</button></>}{!appInstalled&&<button className="web-install" onClick={()=>{if(canInstallApp){void installApp();}else setNotice('Use your browser menu to install Magical Housee on this device.');}}><Download size={16}/> Install</button>}{!(isGame&&r.status==='playing')&&<button className="icon-button" aria-label={music?'Turn music off':'Turn music on'} onClick={()=>setMusic(!music)}>{music?<Volume2 size={19}/>:<VolumeX size={19}/>}</button>}</div>{sharedPlayerHeader&&(isGame?<span className="home-header-logo"><NextImage unoptimized width={1223} height={1286} src="/magical-housee-logo-gold.png" alt="Magical Housee"/></span>:<Link className="home-header-logo" href="/" aria-label="Magical Housee home" prefetch={false}><NextImage unoptimized width={1223} height={1286} src="/magical-housee-logo-gold.png" alt="Magical Housee"/></Link>)}</header>}<main>
 {!adminApp&&!isGame&&screen==='home'&&!!data?.ranking?.length&&<section className="weekly-star" aria-label="This week's star">
 <div className="weekly-star-row">
  <details>
   <summary aria-label={`This week's star: ${data.ranking[0].name} with ${data.ranking[0].xp} XP. Open rankings.`}>
    <span className="weekly-star-message" aria-hidden="true">THIS WEEK’S STAR · <strong>{data.ranking[0].name}</strong> with {data.ranking[0].xp} XP</span>
   </summary>
   <ol>{data.ranking.map((player:{id:string;name:string;avatar:string;xp:number;title?:string})=><li key={player.id}><span className="weekly-rank-avatar"><PlayerAvatar value={player.avatar}/></span><b>{player.name}</b> · {player.xp} XP</li>)}</ol>
  </details>
 </div>
</section>}
 {error&&<div className="alert" role="alert">{error}<button onClick={()=>{setError('');refresh();}}>Retry</button></div>}{notice&&<div className="toast" role="status">{notice}</div>}
 {isGame?r.status==='waiting'?r.mode.startsWith('room')?<section className="panel private-room-lobby private-room-dashboard"><div className="private-room-title"><span className="room-view-badge">{r.host===p?.id?'HOST VIEW':'PLAYER VIEW'}</span><h1>Private Room</h1><span className="private-mode-label">{r.mode==='room-power'?'Power Game':'Normal Game'}</span></div><div className="private-room-summary"><div className="private-code-row"><div><small>Game ID</small><div className="private-code-value"><b>{r.id}</b><button type="button" className="icon-button" aria-label="Copy Game ID" onClick={()=>copy(r.id)}><Copy size={17}/></button></div></div><button type="button" className="gold private-share-button" onClick={()=>void shareRoom(r.id)}>Share Room Link</button></div><div className="private-summary-grid"><div><Users size={19}/><small>Room host</small><b>{r.members.find((m:RoundMember)=>m.id===r.host)?.name||'Host'}</b></div><div><Users size={19}/><small>Players joined</small><b>{r.members.length}</b></div><div><Coins size={19}/><small>Prize pool</small><b>{pool} coins</b></div></div><div className="private-ticket-summary"><span>Your tickets: <b>{r.tickets.length}</b></span><span>Entry: <b>{r.price*r.tickets.length} coins</b></span></div></div><RoomReadinessPanel key={r.id} room={r} playerId={p?.id} busy={busy} onAction={act}/><div className="lobby-actions"><button className="outline" onClick={()=>act({action:'leave',round:r.id})} disabled={busy}><House size={17}/> Return Home</button></div><small className="lobby-refund">Leaving before the round starts returns your ticket coins.</small></section>:<PublicLobby key={r.id} round={r} playerId={p?.id} pool={pool} busy={busy} serverNow={estimatedServerNow} onRefresh={()=>void refresh(true)} onLeave={()=>void act({action:'leave',round:r.id})} onCopy={()=>void copy(r.id)}/>:r.status==='finished'?<RoundResult round={r} playerId={p?.id} busy={busy} celebration={<WinnerCelebration/>} renderTicket={ticket} onHome={()=>void act({action:'return',round:r.id})} onAgain={async()=>{if(await act({action:'return',round:r.id})){if(r.mode==='event'&&!data?.activeEvent){setScreen('events');return;}if(r.mode!=='event'&&data?.activeEvent){setScreen('events');return;}setPrice(r.mode==='event'?0:r.price);choose(r.mode);}}}/>:<>{roundInfo&&<section className="live-round-help" role="region" aria-label="Game instructions"><strong>How to claim</strong><button type="button" aria-label="Close game instructions" onClick={()=>setRoundInfo(false)}>×</button><p>Tap a called number to star it. Tap again to undo. Claim only once all 15 are complete. Tickets completed by the same called number share the coin pool, even if only one player taps Claim first.</p></section>}<div className="tickets live-tickets">{r.tickets.map((t:Ticket,i:number)=>ticket(t,i))}</div>{r.tickets.length>0&&r.tickets.every((t:Ticket)=>t.disqualified)&&<section className="panel early-exit"><p>All your tickets are disqualified. Your spent coins remain in this round.</p><button className="outline" disabled={busy} onClick={()=>act({action:'return',round:r.id})}>Return to home</button></section>}</>:
 adminApp?<div className="admin-console"><AdminSectionNav screen={screen} onTab={adminNavigate}/><AdminPageHeading screen={screen} onRefresh={()=>{setAdminRefreshKey(k=>k+1);void refresh(true);}}>{screen==='events'&&adminEventScope==='upcoming'&&<button type="button" className="outline small" onClick={()=>setAdminEventScope('all')}>All events</button>}{screen==='events'&&<button type="button" className="gold small" onClick={()=>{clearEventForm();setAdminEventEditorOpen(true)}}><Plus size={17}/> Create event</button>}</AdminPageHeading>{data?.admin&&<>{!p&&<button className="gold" onClick={()=>setModal('login')}>Create admin player profile</button>}{screen==='home'?<AdminDashboardOverview data={data} token={accessToken} refreshKey={adminRefreshKey} onNavigate={adminNavigate} recent={<AdminRoundList title="Recent matches" rounds={(data.stats.rounds||[]).filter((r:AdminRound)=>r.status==='finished').slice(-5)} players={data.stats.players||[]}/>}/>:screen==='players'?<><AdminSearchBox value={adminSearch} onChange={adminQuery} placeholder="Search player name or Player ID"/><AdminPlayersDirectory now={now} data={data} query={adminSearch} act={act} token={accessToken} filter={adminPlayerFilter} setFilter={adminPlayerScope}/></>:screen==='matches'?<><AdminSearchBox value={adminSearch} onChange={adminQuery}/><div className="admin-match-filters admin-five-filters" role="group" aria-label="Match type">{([['all','All matches'],['regular','Regular'],['event','Events'],['live','Live'],['completed-today','Completed today']] as const).map(([key,label])=><button key={key} type="button" className={adminHistoryMode===key?'active':''} onClick={()=>adminMatchScope(key)}>{label}</button>)}</div><AdminMatchesDirectory now={now} data={data} query={adminSearch} mode={adminHistoryMode}/></>:screen==='reports'?<><AdminMatchExport token={accessToken}/><AdminWalletAudit data={data}/></>:<div className="admin-events-layout">{adminEventEditorOpen&&<AdminEventEditor key={editingEventId||'new-event'} event={editingEventId?data.events.find((event:EventEntry)=>event.id===editingEventId):undefined} token={accessToken} busy={busy} serverError={error} onClose={()=>{clearEventForm();setAdminEventEditorOpen(false);setError('')}} onSave={act}/>}<AdminEventsList now={now} events={data.events||[]} scope={adminEventScope} onEdit={editEvent} onCancel={id=>void act({action:'deleteEvent',id})} token={accessToken} busy={busy} onAction={act}/></div>}</>}</div>:
 screen==='profile'?p?<PlayerDashboard player={p} token={accessToken} onEdit={()=>{setError('');setScreen('edit-profile');}} onHistory={()=>setModal('coins')} onLogout={signOutSocial} install={<>{!appInstalled&&<button className="gold profile-install" onClick={()=>{if(canInstallApp){void installApp();}else setNotice('Use your browser menu to install Magical Housee on this device.');}}><Download size={18}/> Download app</button>}</>} onShare={()=>void shareReferral(p.referral)} gameHistory={<ProfileMatchHistory token={accessToken}/>}/>:<button className="gold" onClick={()=>setModal('login')}>Create your player profile</button>:
 screen==='events'?<><p className="eyebrow">SOMETHING TO LOOK FORWARD TO</p><h1>More players. More magic.</h1><div className="events-list">{data?.events?.filter((e:EventEntry)=>e.end>now&&!e.limitReached&&!e.stoppedAt).length?data.events.filter((e:EventEntry)=>e.end>now&&!e.limitReached&&!e.stoppedAt).map((e:EventEntry)=><section className="panel" key={e.id}>{e.posterUrl&&<NextImage unoptimized width={1280} height={1280} className="event-poster" src={e.posterUrl} alt={e.name+" event poster"}/>}<Trophy className="gold-text"/><h2>{e.name}</h2>{e.description&&<p>{e.description}</p>}<p>{new Date(e.start).toLocaleString()} – {new Date(e.end).toLocaleTimeString()}</p><p>{e.mode||'normal'} · 1 Event Pass per ticket · max {e.maxTickets||5} tickets · {e.minPlayers||2}–{e.maxPlayers||100} players</p><p>Prize: {e.prizeCoins??e.price} virtual Game Coins per round. Entry uses Event Passes only.</p><p>{p?.eventPasses||0} Event Pass{p?.eventPasses===1?'':'es'} available. Earn 1 for each 100 XP.</p><button className="gold" disabled={e.start>now||!!e.pausedAt||e.nextRoundAt>now||!((p?.eventPasses||0)>0)} onClick={()=>{setPrice(0);choose('event');}}>{e.start>now?'Coming soon':e.pausedAt?'Event paused':e.nextRoundAt>now?'Round break':'Join event'}</button></section>):<section className="panel empty"><CalendarDays size={42}/><h2>The next occasion is on its way.</h2><p>Events scheduled by your host will appear here.</p><button className="outline" onClick={()=>setScreen('home')}>Back to the game lobby</button></section>}</div></>:
 <><div className="section-top"><div><p className="eyebrow">STEP RIGHT IN</p><h1>{p?`Welcome back, ${p.name}.`:'Your lucky table awaits.'}</h1><p>A familiar game. A little extra magic.</p></div><div className="wallet"><span><Coins size={19}/> GAME COINS</span><b>{p?p.coins.toLocaleString():'500'}<small>{p?'No cash value':'Welcome coins on signup'}</small></b></div></div>{referralVisible&&<section className="referral-spotlight"><Users size={21}/><div><b>Referral bonus · 500 Game Coins each</b><small>{p?"Share your code "+p.referral+" with a new player.":"Sign in and invite a friend to earn bonus coins together."}</small></div><button className="outline small" onClick={()=>p?void shareReferral(p.referral):setModal("login")}>{p?"Share referral link":"Sign in"}</button><button type="button" className="referral-dismiss" aria-label="Cancel referral bonus message" onClick={()=>dismissReferralVisit()}>Cancel</button></section>}<section className="marquee"><div className="marquee-copy"><span className="tag">15 NUMBERS. ONE MAGICAL MOMENT.</span><h2>Make yourself<br/>at <em>Housee.</em></h2><p>Pick your tickets, catch your numbers,<br/>and let the good times roll.</p><button className="gold" onClick={()=>choose('online')}><TicketIcon size={18}/> Find a table</button></div><div className="hero-logo"><Logo/></div></section>{data?.activeEvent&&<div className="event-banner"><Trophy/><span><b>{data.activeEvent.name} is live</b> · Online tables are reserved for this event.</span><button className="gold small" onClick={()=>{setPrice(0);choose('event');}}>Join event</button></div>}<div className="section-top compact"><h2>Choose your kind of magic</h2><span className="muted">A seat for every mood</span></div><div className="mode-grid">{([['online',Globe,'Online play','A new table. New lucky faces.','FIND YOUR TABLE','violet'],['friends',Users,'Play with friends','Your people. Your house rules.','BRING THE GANG','pink'],['events',Trophy,'Events','Special occasions, bigger moments.','SEE WHAT’S ON','amber'],['room',DoorOpen,'Play in room','Have a code? Come on in.','ENTER A ROOM','teal']] as const).map(([id,Icon,title,desc,cta,color])=><button className={'mode-card '+color} key={id} aria-label={title} onClick={()=>id==='events'?setScreen('events'):choose(id==='friends'?'room':id)}><div className="mode-icon"><Icon size={25}/></div><h3 aria-hidden="true">{title}</h3><p aria-hidden="true">{desc}</p><span aria-hidden="true">{cta}<Plus size={15}/></span></button>)}<p className="home-practice-link"><a className={p ? "outline" : "gold"} href="/practice">Practice Mode</a></p></div><div className="bottom-grid"><section className="power-banner"><div className="power-symbol"><Sparkles size={30}/></div><div><span className="eyebrow">A TWIST OF MAGIC</span><h3>One number away? Use a power.</h3><p>Your first power on every ticket is on the house.</p></div><button className="outline" onClick={()=>choose('power')}>Play with powers</button></section><section className="referral"><Users size={22}/><div><h3>Good games are better together.</h3><p>{p?`Your referral code: ${p.referral} · Both players get 500 Game Coins`:'Join with a valid referral and receive 500 extra Game Coins.'}</p><div className="share-links"><button onClick={()=>p?void shareReferral(p.referral):setModal('login')}>Share referral link</button></div></div></section></div><footer className="home-footer"><div className="home-redeem"><button type="button" className="redeem-gift" aria-label="Redeem" onClick={()=>setModal(p?"redeem":"login")}><span className="redeem-surprise-stage" aria-hidden="true"><span className="redeem-surprise-glow"/><span className="redeem-surprise-ring"/><span className="redeem-surprise-body"/><span className="redeem-surprise-lid"/><span className="redeem-surprise-passes"><i/><i/><i/><i/><i/><i/><i/><i/></span><span className="redeem-surprise-coins"><i/><i/><i/><i/></span><span className="redeem-surprise-sparks"><i/><i/><i/><i/><i/><i/><i/><i/></span></span></button><span className="redeem-host-stage" aria-hidden="true"><span className="redeem-host-sprite"/></span></div><FollowShortcut onOpen={()=>setModal('follow')}/><div className="home-footer-links"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/how-to-play">How to play</a><a href="/about">About</a></div><nav className="home-bottom-nav" aria-label="Home rewards"><button type="button" onClick={()=>setModal('spin')}><span className="spin-shortcut-icon" aria-hidden="true"/><span>Spin</span></button><button type="button" onClick={()=>setModal('tasks')}><ClipboardCheck size={23} className="home-tasks-icon" aria-hidden="true"/><span>Tasks</span></button>{rewardedAvailable&&<button type="button" onClick={()=>setModal('ads')}><PlayCircle size={21}/><span>Ads</span></button>}</nav></footer></>}
 </main></div>{shareRoomId&&<div className="modal-backdrop" onClick={()=>setShareRoomId('')}><section className="modal share-room-modal" role="dialog" aria-modal="true" aria-label="Share room link" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setShareRoomId('')} aria-label="Close">×</button><h2>Invite players</h2><p>Share this room link before starting the game.</p><div className="share-room-actions"><a className="gold" target="_blank" rel="noopener noreferrer" href={'https://wa.me/?text='+encodeURIComponent('Join my Magical Housee room! '+location.origin+'/?room='+shareRoomId)}>WhatsApp</a><a className="outline" target="_blank" rel="noopener noreferrer" href={'https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(location.origin+'/?room='+shareRoomId)}>Facebook</a><a className="outline" target="_blank" rel="noopener noreferrer" href={'https://t.me/share/url?url='+encodeURIComponent(location.origin+'/?room='+shareRoomId)}>Telegram</a><button className="outline" onClick={()=>void copy(location.origin+'/?room='+shareRoomId)}>Copy link for Instagram or messages</button></div><small>On supported phones, Share room link opens the device share menu with installed apps and contacts.</small></section></div>}{modal&&<div className={"modal-backdrop "+(modal==="editProfile"?"mh-edit-backdrop":modal==="spin"?"spin-fullscreen-backdrop":modal==="redeem"||modal==="tasks"?"redeem-fullscreen-backdrop":"")} onClick={()=>setModal('')}><section className={"modal "+(modal==="editProfile"?"mh-edit-modal":modal==="spin"?"spin-fullscreen-modal":modal==="redeem"||modal==="tasks"?"redeem-fullscreen-modal":modal==="join"?"ticket-join-modal"+(isPrivateMode?" room-join-modal":""):"")} role="dialog" aria-modal="true" aria-label={modal==='editProfile'?'Edit Profile':modal==='login'?'Player sign in':modal==='spin'?'Daily spin':modal==='tasks'?'Daily tasks':modal==='ads'?'Ads':modal==='coins'?'Game Coin history':modal==='online'?'Online players':modal==='redeem'?'Redeem rewards':modal==='follow'?'Follow Magical Housee':'Join a game'} onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setModal('')} aria-label={modal==="spin"?"Close spin view":"Close"}>{modal==="spin"?"Close":"×"}</button>{modal==='editProfile'&&p?<EditPlayerProfile player={p} token={accessToken} busy={busy} onLogout={signOutSocial} onCancel={()=>setModal('')} onSave={async values=>{const saved=await act({action:'profile',...values});if(saved)setNotice('Profile updated successfully.');return !!saved}}/>:modal==='follow'?<FollowPanel/>:modal==='redeem'?<RedeemPass coins={p?.coins||0} passes={p?.eventPasses||0} busy={busy} sound={music} onRedeem={quantity=>act({action:'redeemPass',quantity})}/>:modal==='online'?<><h2>Online players</h2>
 {onlineListError&&<p role="status">Could not refresh the list. Retrying shortly.</p>}
 {!onlineList&&!onlineListError&&<p role="status">Loading online players…</p>}
 {onlineList&&<><p>{onlineList.total} online{onlineList.total>onlineList.players.length&&" · Showing the 100 most recently active"}</p>
 {onlineList.players.length?<ul className="online-player-list">{onlineList.players.map((player,index)=><li key={index}><span className="avatar" aria-hidden="true"><PlayerAvatar value={player.avatar}/></span><b>{player.name}</b></li>)}</ul>:<p>No active players right now.</p>}</>}
 </>:modal==='coins'?<><p className="eyebrow">GAME COINS</p><h2>Coin history</h2><p className="coin-history-balance">Balance <strong>{(p?.coins||0).toLocaleString()} coins</strong></p>{p?.coinHistory?.length?<ol className="coin-history-list">{p.coinHistory.map((entry:CoinEntry)=><li key={entry.id}><div><b>{entry.reason}</b><small>{new Date(entry.at).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}{entry.roundId?` · Match ${entry.roundId}`:''}</small></div><div className={entry.amount>0?'coin-credit':'coin-debit'}><strong>{entry.amount>0?'+':''}{entry.amount.toLocaleString()}</strong><small>Balance {entry.balance.toLocaleString()}</small></div></li>)}</ol>:<p>New coin transactions will appear here. Earlier activity was not itemized.</p>}</>:modal==='spin'?<><h2 className="spin-view-title">Daily Spin</h2><div className={'spin-show '+(spinCelebrating?'celebrating landed':'')}><div className="spin-stage"><div className="spin-bulb-ring" aria-hidden="true">{Array.from({length:30},(_,i)=><i key={i} style={{'--bulb-index':i} as CSSProperties}/>)}</div><span className="spin-pointer" aria-hidden="true"/><div ref={spinWheel} className={'daily-spin-wheel '+(spinAnimating&&spinTarget?'landing':shownSpinAngle?'settled':'')} style={{'--spin-target':`${shownSpinAngle}deg`} as CSSProperties} onAnimationEnd={event=>{if(event.animationName==='spin-land')finishSpin();}} role="img" aria-label="Ten prize segments including No Reward"><div className="spin-wheel-face"/>{spinPrizes.map(([key,label],i)=><span className={'spin-sector '+(key==='event-pass'?'silver-sector':i%2===0?'red-sector':'yellow-sector')+(spinLabelFlipped(i)?' spin-sector-flipped':'')} key={key} style={{'--sector-index':i} as CSSProperties}>{label}</span>)}<span className="spin-hub"><NextImage unoptimized width={102} height={98} src="/app-icon.png" alt="Magical Housee logo" /></span></div></div></div><div className="spin-view-controls">{spinUsed?<p className="reward-status" role="status">{spinAnimating||!spinRevealed?'Spinning…':p?.lastSpinPrize==='no-reward'?'No reward this time. Try again tomorrow.':`You won ${p?.lastSpinPrize?prizeLabel(p.lastSpinPrize):(p?.lastSpinReward||0)+' Coins'}!`}</p>:<button className="gold full" disabled={busy||spinAnimating} onClick={()=>{if(!p){setModal('login');return;}setSpinCelebrating(false);setSpinAnimating(true);setSpinRevealed(false);setSpinTarget(0);setSpinAudioActive(true);if(spinResumeTimer.current)clearTimeout(spinResumeTimer.current);if(music){spinSound.current??=new AudioContext();void spinSound.current.resume().then(()=>{spinTone(460,.09,.125);}).catch(()=>{});}void act({action:'spin'}).then(ok=>{if(!ok){setSpinAnimating(false);setSpinRevealed(true);setSpinAudioActive(false);}});}}>{busy?'Preparing spin…':p?'Spin now':'Sign in to spin'}</button>}{spinUsed&&<p className="spin-countdown" role="timer">Next free spin in <b>{spinResetCountdown}</b> · resets at 12:00 AM India time</p>}</div></>:modal==='tasks'?<TasksView todayKey={todayKey} now={now} claimedDates={p?.dailyClaims||{}} signedIn={!!p} busy={busy} sound={music} coins={p?.coins||0} xp={p?.weeklyXp||0} challenges={data?.weeklyChallenges||[]} calendar={onClaim=><DailyCalendar todayKey={todayKey} claimedDates={p?.dailyClaims||{}} disabled={busy||!p} onClaim={onClaim}/>} onSignIn={()=>setModal('login')} onDaily={()=>act({action:'dailyClaim'})} onChallenge={id=>act({action:'claimWeeklyChallenge',challengeId:id})}>{rewardedAvailable&&<button className="outline full" onClick={()=>setModal('ads')}>Watch an ad</button>}</TasksView>:modal==='ads'?<><p className="eyebrow">ADS</p><h2>Rewarded ads</h2><TaskProgress title="Today ads" value={adCount} target={20} unit="completed ads on this device"/><RewardedAds onGranted={recordAd}/><button className="outline full" onClick={()=>setModal('tasks')}>Back to tasks</button></>:modal==='login'?<><p className="eyebrow">WELCOME TO THE HOUSE</p><h2>{p?'Make it yours.':signup?'Your magic starts here.':'Take your seat.'}</h2>{data?.signedOut?<>{socialReady?<><p className="hint">Sign in to create your player profile or continue playing.</p><button className="gold full" onClick={()=>signInSocial('google')}>Continue with Google</button>{stagingEmailEnabled&&<form onSubmit={event=>{event.preventDefault();void signInStaging();}}><label>Staging test email<input type="email" value={testEmail} onChange={event=>setTestEmail(event.target.value)} required/></label><label>Staging test password<input type="password" value={testPassword} onChange={event=>setTestPassword(event.target.value)} required/></label><button type="submit" className="gold">Sign in to staging</button></form>}{facebookReady&&<button className="outline full" onClick={()=>signInSocial('facebook')}>Continue with Facebook</button>}</>:<><p className="hint">Google sign-in is temporarily unavailable. Please try again shortly.</p></>}<button className="outline full signup-switch" onClick={()=>setSignup(!signup)}>{signup?'Already a player? Log in':'New here? Sign up'}</button></>:<form onSubmit={e=>{e.preventDefault();act({action:'profile',name,avatar,referralCode});}}><label>Player name<input required value={name} maxLength={30} onChange={e=>setName(e.target.value)} placeholder="What should we call you?"/></label><label>Choose your anime character</label><AvatarCustomizer value={avatar} onChange={setAvatar} progress={{xp:p?.lifetimeXp??p?.playerXp??0,wins:0}}/><p className="hint">{p?'Your history and coins stay with your account.':referralCode?'You receive 500 welcome coins plus 500 referral coins.':'Your account starts with 500 free Game Coins.'}</p><button disabled={busy} className="gold full">{p?'Save profile':'Join Magical Housee'}</button></form>}</>:<><p className="eyebrow">{isPrivateMode?'PLAY WITH FRIENDS':'PICK YOUR LUCKY TICKETS'}</p><h2>{isPrivateMode?'Private Room':labels[matchedRoom?.mode||mode]}</h2>{p&&<div className="join-wallet">{mode==='event'?<TicketIcon size={22}/>:<span className="header-wallet-coin" aria-hidden="true"/>}<span>Available: <strong>{mode==='event'?`${(p.eventPasses||0).toLocaleString()} Event Passes`:`${p.coins.toLocaleString()} coins`}</strong></span></div>}{isPrivateMode&&<><div className="room-flow-tabs" role="group" aria-label="Private room options"><button type="button" aria-pressed={!joiningPrivateRoom} className={!joiningPrivateRoom?'active':''} onClick={()=>{setRoomIntent('create');setRoom('');setRoomPreview(null);setCount(1);setError('');}}><Plus size={18}/> Create Room</button><button type="button" aria-pressed={joiningPrivateRoom} className={joiningPrivateRoom?'active':''} onClick={()=>{setRoomIntent('join');setRoom('');setRoomPreview(null);setCount(1);setError('');}}><DoorOpen size={18}/> Join Room</button></div>{!joiningPrivateRoom?<><h3 className="join-section-title">Choose game mode</h3><div className="room-mode-options" role="group" aria-label="Room game mode"><button type="button" aria-pressed={mode==='room'} className={mode==='room'?'active':''} onClick={()=>setMode('room')}><TicketIcon size={21}/><strong>Normal Game</strong><small>Standard gameplay</small></button><button type="button" aria-pressed={mode==='room-power'} className={mode==='room-power'?'active':''} onClick={()=>setMode('room-power')}><Sparkles size={21}/><strong>Power Game</strong><small>One free power per ticket</small></button></div><h3 className="join-section-title">Maximum tickets per player</h3><div className="room-limit-options" role="group" aria-label="Maximum tickets per player">{[1,2,3,4,5].map(n=><button type="button" key={n} aria-pressed={limit===n} className={limit===n?'active':''} onClick={()=>{setLimit(n);setCount(Math.min(count,n));}}>{n}</button>)}</div></>:<><label className="room-id-label">Enter Game ID<input value={room} maxLength={16} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={e=>{setRoom(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''));setRoomPreview(null);setCount(1);setError('');}} placeholder="16-character Game ID"/></label>{matchedRoom?<section className="room-preview-card" aria-label="Room details"><div className="room-preview-heading"><span className="lobby-status-dot"/><strong>{matchedRoom.hostName}’s room</strong><span>Open</span></div><dl><div><dt>Game mode</dt><dd>{matchedRoom.mode==='room-power'?'Power Game':'Normal Game'}</dd></div><div><dt>Ticket price</dt><dd><span className="header-wallet-coin"/>{matchedRoom.price} coins</dd></div><div><dt>Maximum tickets</dt><dd>{matchedRoom.limit} per player</dd></div><div><dt>Players joined</dt><dd>{matchedRoom.players}</dd></div></dl><small>Room rules and price are set by the host.</small></section>:<p className="room-lookup-status" role="status">{roomPreview?.loading?'Checking room…':roomPreview?.error||(room.length===16?'Checking Game ID…':'Enter the complete Game ID shared by the host.')}</p>}{matchedRoom&&typeof navigator!=='undefined'&&/Android/i.test(navigator.userAgent)&&!window.matchMedia('(display-mode: standalone)').matches&&<div className="room-open-app"><a className="outline" href={roomAppLink(room.trim())}>Open in Magical Housee app</a><small>If WhatsApp keeps this page open, use its menu to open the link in Chrome, then choose Magical Housee. You can also join here.</small></div>}</>}</>}{!joiningPrivateRoom&&mode!=='event'&&<h3 className="join-section-title">Choose ticket price</h3>}{mode==='event'&&<p className="hint">1 Event Pass per ticket · {p?.eventPasses||0} available · maximum {data?.activeEvent?.maxTickets||5} tickets</p>}{!joiningPrivateRoom&&mode!=='event'&&<div className="price-options">{[5,10,20,50].map(n=><button type="button" className={price===n?'selected':''} key={n} aria-pressed={price===n} aria-label={`${n} Game Coins per ticket`} onClick={()=>setPrice(n)}><span>{n}</span></button>)}</div>}{roomJoinReady&&<><div className="quantity join-quantity"><h3 className="join-section-title">Number of tickets</h3><div><button type="button" aria-label="Fewer tickets" disabled={count<=1} onClick={()=>setCount(Math.max(1,count-1))}><Minus size={20}/></button><b aria-label={`${count} tickets`}>{count}</b><button type="button" aria-label="More tickets" disabled={count>=ticketCap} onClick={()=>setCount(Math.min(ticketCap,count+1))}><Plus size={20}/></button></div><small>Maximum {ticketCap} ticket{ticketCap===1?'':'s'}</small></div><div className="total"><span>{mode==='event'?'Event entry':'Total entry'}</span><b>{mode==='event'?<TicketIcon size={20}/>:<span className="header-wallet-coin" aria-hidden="true"/>}<span>{mode==='event'?`${count} Event Pass${count===1?'':'es'}`:joiningPrivateRoom?`${count*(matchedRoom?.price||0)} coins`:`${count*price} coins`}</span></b></div><div className="join-player-notice"><Users size={25}/><div><strong>2 players needed to start</strong><small>{mode.startsWith('room')?'The host starts the game when an opponent joins.':'30-second countdown after an opponent joins.'}{(matchedRoom?.mode||mode).includes('power')?' One power per ticket.':''}</small></div></div></>}{!p?<button className="gold full" disabled={!roomJoinReady} onClick={()=>setModal('login')}>Sign in to join</button>:<button className="gold full" disabled={busy||!roomJoinReady||mode==='event'&&(p.eventPasses||0)<count} onClick={()=>act({action:'join',mode:matchedRoom?.mode||mode,price:matchedRoom?.price||price,count,limit,room:joiningPrivateRoom?room.trim():''})}>{busy?'Joining…':joiningPrivateRoom?'Join Room':isPrivateMode?'Create Room':'Get Tickets & Join'}</button>}</>}{error&&<p role="alert" className="form-error">{error}</p>}</section></div>}</div>;
}







