import {PlayerAvatar} from './avatar-art';
import {useEffect,useRef,useState} from 'react';
import {BellRing,CheckCircle2,Clock3,Crown,UserMinus,Users} from 'lucide-react';
import type {RoomReadiness,RoomSignal} from './engine';
type Member={id:string;name?:string;avatar?:string;count:number};
type ReadyRoom={id:string;host:string;price:number;members:Member[];roomReady?:Record<string,RoomReadiness>;roomSignals?:RoomSignal[]};
const signalText=(s:RoomSignal)=>s.type==='ready'?`${s.name} is ready to play!`:s.type==='wait'?`${s.name} requests more time.`:s.type==='start-request'?`${s.name}: Let's start the game!`:s.type==='all-ready'?'All players are ready!':`${s.name} was removed from this room.`;
const pattern=(s:RoomSignal)=>s.type==='ready'?[90]:s.type==='wait'?[90,70,90]:s.type==='start-request'?[100,75,100,75,100]:s.type==='all-ready'?[250]:[100,80,100];
export function roomVibrate(pattern:number[]){try{if(typeof navigator!=='undefined'&&document.visibilityState==='visible'&&typeof navigator.vibrate==='function')navigator.vibrate(pattern);}catch{/* Browser and device settings can disable vibration. */}}
export function RoomReadinessPanel({room,playerId,busy,onAction}:{room:ReadyRoom;playerId?:string;busy:boolean;onAction:(action:Record<string,unknown> & {action:string})=>Promise<unknown>}){
 const host=room.host===playerId,ready=room.roomReady||{},readyCount=room.members.filter(m=>ready[m.id]==='ready').length,allReady=room.members.length>=2&&readyCount===room.members.length;
 const [confirmId,setConfirmId]=useState<string|null>(null),[recentSignals,setRecentSignals]=useState<RoomSignal[]>([]);
 const seen=useRef({key:'',seq:0});
 const signals=room.roomSignals;
 const me=playerId?ready[playerId]:undefined;
 useEffect(()=>{
  const key='housee-room-signals:'+room.id+':'+playerId;
  if(seen.current.key!==key){let seq=0;try{seq=Number(sessionStorage.getItem(key)||0);}catch{}seen.current={key,seq};}
  const newSignals=(signals||[]).filter(s=>s.seq>seen.current.seq);
  if(!newSignals.length)return;
  seen.current.seq=Math.max(...newSignals.map(s=>s.seq));try{sessionStorage.setItem(key,String(seen.current.seq));}catch{}
  const fresh=newSignals.filter(s=>Date.now()-s.at<120000);
  if(fresh.length){
   setRecentSignals(previous=>[...previous.filter(s=>!fresh.some(n=>n.seq===s.seq)),...fresh].slice(-3));
   const incoming=fresh.filter(s=>s.from!==playerId||s.type==='all-ready');
   if(incoming.length)roomVibrate(incoming.slice(-3).flatMap((s,index)=>[...(index?[100]:[]),...pattern(s)]));
  }
 },[room.id,playerId,signals]);
 if(confirmId&&!room.members.some(m=>m.id===confirmId))setConfirmId(null);
 return <section className="room-readiness" aria-label="Room readiness">
  <div className="room-readiness-heading"><span><Users size={18}/><strong>Players ready</strong></span><b>{readyCount}/{room.members.length}</b></div>
  <div className="room-readiness-track"><i style={{width:`${room.members.length?readyCount/room.members.length*100:0}%`}}/></div>
  <div className="room-signal-box" aria-live="polite"><BellRing size={19}/><div>{recentSignals.length?<><strong>{signalText(recentSignals.at(-1)!)}</strong>{recentSignals.slice(0,-1).reverse().map(s=><small key={s.seq}>{signalText(s)}</small>)}</>:<><strong>{allReady?'All players are ready!':'Room notifications'}</strong><small>{host?'Send Let’s Start to ask everyone if they are ready.':'Tap Ready or Please Wait to notify the host.'}</small></>}</div></div>
  <h3>Joined players · {room.members.length}</h3>
  <div className="room-ready-roster">{room.members.map(m=><div className="room-ready-member" key={m.id}><span className="avatar"><PlayerAvatar value={m.avatar}/></span><div className="room-ready-identity"><b>{m.name||'Player'}{m.id===room.host&&<span className="room-host-badge"><Crown size={10}/> HOST</span>}{m.id===playerId&&<small> (You)</small>}</b><small>{m.count} ticket{m.count===1?'':'s'}</small></div><span className={`ready-status ${ready[m.id]||'pending'}`}><i/>{ready[m.id]==='ready'?'Ready':ready[m.id]==='wait'?'Please wait':'Not ready'}</span>{host&&m.id!==playerId&&<button className="room-remove-button" type="button" disabled={busy} aria-label={`Remove ${m.name} from room`} onClick={()=>setConfirmId(m.id)}><UserMinus size={14}/><span>Remove</span></button>}</div>)}</div>
  {confirmId&&<div className="room-remove-confirm" role="alert"><strong>Remove {room.members.find(m=>m.id===confirmId)?.name}?</strong><p>Their entry coins will be refunded. They can rejoin using the room link or Game ID before the round starts.</p><div><button className="outline" disabled={busy} onClick={()=>setConfirmId(null)}>Cancel</button><button className="gold" disabled={busy} onClick={async()=>{if(await onAction({action:'roomRemove',round:room.id,playerId:confirmId}))setConfirmId(null);}}>Remove player</button></div></div>}
  {host?<div className="room-ready-actions host"><button className="outline" disabled={busy||room.members.length<2} onClick={()=>onAction({action:'roomStartRequest',round:room.id})}><BellRing size={17}/> Let’s Start!</button><button className={`gold ${allReady?'room-start-ready':''}`} disabled={busy||!allReady} onClick={()=>onAction({action:'start',round:room.id})}><CheckCircle2 size={17}/> Start Game</button></div>:<div className="room-ready-actions"><button type="button" className={`room-player-ready ${me==='ready'?'active':''}`} disabled={busy||me==='ready'} onClick={()=>onAction({action:'roomReady',round:room.id,status:'ready'})}><CheckCircle2 size={18}/> I’m Ready</button><button type="button" className={`room-player-wait ${me==='wait'?'active':''}`} disabled={busy||me==='wait'} onClick={()=>onAction({action:'roomReady',round:room.id,status:'wait'})}><Clock3 size={18}/> Please Wait</button></div>}
  <p className="room-ready-note">{host?allReady?'Everyone is ready. Start the round whenever you’re ready.':'Start Game unlocks when an opponent is present and everyone is ready.':me==='ready'?'The host has been notified that you’re ready.':me==='wait'?'The host has been notified that you need more time.':'Tell the host when you are ready.'}</p>
 </section>;
}
