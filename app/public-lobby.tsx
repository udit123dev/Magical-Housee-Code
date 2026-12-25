'use client';
import {PlayerAvatar} from './avatar-art';
import {useEffect,useRef,useState} from 'react';
import {Copy,House,Trophy,Users} from 'lucide-react';
import {roomVibrate} from './room-readiness';

type PublicLobbyRound={eventMinPlayers?:number;eventCountdownSeconds?:number;id:string;mode:string;starts:number;price:number;tickets:unknown[];members:{id:string;name?:string;avatar?:string;count:number}[]};
const modeNames:Record<string,string>={online:'Online Play',power:'Play with Powers',event:'Event Round'};
export function PublicLobby({round,playerId,pool,busy,serverNow,onRefresh,onLeave,onCopy}:{round:PublicLobbyRound;playerId?:string;pool:number;busy:boolean;serverNow:()=>number;onRefresh:()=>void;onLeave:()=>void;onCopy:()=>void}){
 const minimum=round.eventMinPlayers||2,hasOpponent=round.members.length>=minimum,active=hasOpponent&&round.starts>0;
 const [,setTick]=useState(0);
 const remaining=active?Math.max(0,round.starts-serverNow()):0;
 const joined=useRef(false),lastVibration=useRef('');
 useEffect(()=>{if(hasOpponent&&!joined.current)roomVibrate([90]);joined.current=hasOpponent;},[hasOpponent]);
 useEffect(()=>{if(!active){lastVibration.current='';return;}const timer=window.setInterval(()=>setTick(t=>t+1),150);return()=>clearInterval(timer);},[active,round.starts,serverNow]);
 const seconds=active?Math.ceil(remaining/1000):0;
 useEffect(()=>{if(!active||seconds<1||seconds>3)return;const key=round.starts+':'+seconds;if(lastVibration.current===key)return;lastVibration.current=key;roomVibrate([60]);},[active,round.starts,seconds]);
 const isEvent=round.mode==='event',ticketCount=round.tickets.length;
 const progress=Math.max(0,Math.min(1,remaining/((round.eventCountdownSeconds||30)*1000)));
 return <section className="panel public-lobby">
  <div className="public-lobby-title"><span>{modeNames[round.mode]||'Game Lobby'}</span><strong className="public-lobby-status" role="status"><i/>{hasOpponent?'Opponent joined':'Looking for an opponent'}</strong></div>
  <div className={'public-lobby-countdown'+(active&&seconds<=3?' countdown-final':'')}><p>{active?'ROUND STARTS IN':hasOpponent?'GET READY':'WAITING FOR PLAYERS'}</p><div className="public-countdown-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle className="public-countdown-track" cx="50" cy="50" r="43"/><circle className="public-countdown-progress" cx="50" cy="50" r="43" pathLength="100" strokeDasharray={`${active?progress*100:100} 100`}/></svg><b aria-label={active?`${seconds} seconds remaining`:'Waiting for an opponent'}>{active?seconds:<Users size={34}/>}</b></div><small>{active?(seconds===0?'Starting…':'Get ready! Your round starts automatically.'):hasOpponent?'Your countdown will begin shortly.':`${Math.max(1,minimum-round.members.length)} more player${minimum-round.members.length===1?'':'s'} needed to start.`}</small></div>
  <div className="public-lobby-stats"><div><b>{round.members.length}</b><span>Players joined</span></div><div><b>{isEvent?'1 pass':<><span className="header-wallet-coin"/>{round.price}</>}</b><span>Ticket price</span></div><div><b>{ticketCount}</b><span>Your tickets</span></div><div><b>{isEvent?`${ticketCount} pass${ticketCount===1?'':'es'}`:<><span className="header-wallet-coin"/>{round.price*ticketCount}</>}</b><span>{isEvent?'Entry passes':'Entry coins'}</span></div></div>
  <div className="public-lobby-prize"><Trophy size={28}/><div><small>{isEvent?'ROUND PRIZE':'TOTAL PRIZE POOL'}</small><strong><span className="header-wallet-coin"/>{pool.toLocaleString()} coins</strong></div></div>
  <div className="public-lobby-code"><small>GAME ID</small><b>{round.id}</b><button type="button" aria-label="Copy Game ID" onClick={onCopy}><Copy size={17}/></button></div>
  <div className="public-lobby-roster"><h3>Joined players <span>{round.members.length}</span></h3><div className="public-lobby-players">{round.members.map(m=><div className="public-lobby-player" key={m.id}><span className="avatar"><PlayerAvatar value={m.avatar}/></span><div><b>{m.name||'Player'}{m.id===playerId&&<em>YOU</em>}</b><small>{m.count} ticket{m.count===1?'':'s'}</small></div></div>)}</div></div>
  <div className="public-lobby-actions">{!hasOpponent&&<button type="button" className="gold" disabled={busy} onClick={onRefresh}>Wait for players</button>}<button type="button" className="outline" disabled={busy||active&&seconds===0} onClick={onLeave}><House size={16}/> Return Home</button></div>
  <small className="public-lobby-refund">Your {isEvent?'Event Passes':'entry coins'} are refunded if you leave before the round starts.</small>
 </section>;
}
