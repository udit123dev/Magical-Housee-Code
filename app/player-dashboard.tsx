'use client';
import {PlayerAvatar} from './avatar-art';
import {avatarTitleName} from './avatar-config';
import {levelProgress} from './player-level';

import {useEffect,useState,type ReactNode} from 'react';
import {Award,Coins,Crown,History,Medal,Star,Ticket,Trophy,Zap} from 'lucide-react';

type Stats={matches:number;wins:number;tickets:number;highestReward:number;powerWins:number};
type Props={
 player:{id:string;publicId?:string;name:string;avatar:string;selectedTitle?:string;coins:number;weeklyXp?:number;playerXp:number;eventPasses?:number;lifetimeXp?:number};
 token:string;onEdit:()=>void;onHistory:()=>void;onLogout:()=>void;
 gameHistory:ReactNode;onShare:()=>void;install:ReactNode;
};
export function PlayerDashboard({player,token,onEdit,onHistory,onLogout,gameHistory,onShare,install}:Props){
 const [stats,setStats]=useState<Stats|null>(null);
 const [failed,setFailed]=useState(false);
 const [retry,setRetry]=useState(0);
 const [historyOpened,setHistoryOpened]=useState(false);
 const requestKey=player.id+":"+token+":"+retry;
 const [statsRequest,setStatsRequest]=useState(requestKey);
 if(statsRequest!==requestKey){setStatsRequest(requestKey);setStats(null);setFailed(false);}
 useEffect(()=>{
  const controller=new AbortController();
  fetch('/api/profile-stats',{headers:token?{Authorization:`Bearer ${token}`}:{},signal:controller.signal})
   .then(response=>{if(!response.ok)throw Error('Statistics unavailable');return response.json()})
   .then(value=>{if(!controller.signal.aborted)setStats(value as Stats)})
   .catch(()=>{if(!controller.signal.aborted)setFailed(true)});
  return()=>controller.abort();
 },[player.id,token,retry]);
 const lifetime=player.lifetimeXp??player.playerXp??0;
 const progression=levelProgress(lifetime); const level=progression.level;
 const progress=progression.percent;
 const format=(value:number)=>value.toLocaleString('en-IN');
 const cards=[{label:'Game Coins',value:format(player.coins),icon:Coins},{label:'Event Passes',value:format(player.eventPasses||0),icon:Ticket},{label:'Weekly XP',value:format(player.weeklyXp||0),icon:Star},{label:'Total Wins',value:stats?format(stats.wins):'—',icon:Trophy}];
 const achievements=[
  {name:'First Victory',value:stats?.wins,target:1,description:'Win your first round',icon:Medal},
  {name:'Housee Champion',value:stats?.wins,target:50,description:'Win 50 rounds',icon:Trophy},
  {name:'Power Master',value:stats?.powerWins,target:10,description:'Win 10 power rounds',icon:Zap},
  {name:'Housee Legend',value:stats?.matches,target:500,description:'Complete 500 rounds',icon:Crown},
 ];
 return <div className="player-dashboard">
  <section className="profile-identity">
   <span className="profile-portrait"><PlayerAvatar value={player.avatar}/></span>
   <h1>{player.name}</h1>
   <span className="earned-title">✦ {avatarTitleName(player.avatar,player.selectedTitle)}</span><small className="profile-public-id">Player ID: {player.publicId||"Assigning…"}</small>
   <div className="profile-level"><b>Level {level}</b><small>{format(lifetime)} recorded lifetime XP</small><div className="profile-xp-track" role="progressbar" aria-label="Progress toward next level" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><i style={{width:`${progress}%`}}/></div><small>{format(progression.remaining)} XP to Level {level+1}</small></div>
   <button className="outline" onClick={onEdit}>Edit profile</button>
  </section>
  <div className="profile-balance-grid">{cards.map(({label,value,icon:Icon})=><div key={label}><Icon aria-hidden="true"/><span>{label}</span><strong>{value}</strong></div>)}</div>
  <section className="profile-performance panel">
   <h2>Game statistics</h2>
   {stats?<dl><div><dt>Matches played</dt><dd>{format(stats.matches)}</dd></div><div><dt>Matches won</dt><dd>{format(stats.wins)}</dd></div><div><dt>Win percentage</dt><dd>{stats.matches?(stats.wins/stats.matches*100).toFixed(1):'0'}%</dd></div><div><dt>Tickets played</dt><dd>{format(stats.tickets)}</dd></div><div><dt>Highest round reward</dt><dd>{format(stats.highestReward)} coins</dd></div></dl>:<p>{failed?'Statistics could not load.':'Loading statistics…'} {failed&&<button className="outline small" onClick={()=>setRetry(v=>v+1)}>Retry</button>}</p>}
  </section>
  <details className="profile-menu-group" open><summary><Award size={20}/> Achievements</summary><div className="profile-achievement-list">{achievements.map(({name,value,target,description,icon:Icon})=>{
   const earned=value!==undefined&&value>=target;
   return <article key={name} className={earned?'earned':''}><div className="profile-badge"><Icon/></div><div><b>{name}</b><small>{description}</small><small>{value===undefined?'Loading…':earned?'Earned':`${Math.min(value,target)}/${target}`}</small></div></article>;
  })}</div></details>
  <details className="profile-menu-group" onToggle={e=>{if(e.currentTarget.open)setHistoryOpened(true)}}><summary><History size={20}/> Your game history</summary>{historyOpened&&gameHistory}</details>
  <button className="profile-menu-button" onClick={onHistory}><Coins size={20}/> Coin transaction history</button>
  <div className="profile-menu-group profile-referral-row"><span>Share referral link</span><button type="button" className="gold small" onClick={onShare}>Share</button></div>
  {install}
  <button className="outline profile-signout" onClick={onLogout}>Log out</button>
 </div>;
}



