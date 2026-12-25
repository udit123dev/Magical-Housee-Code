'use client';
import {PlayerAvatar} from './avatar-art';

import type {ReactNode} from 'react';
import {Coins,Crown,RotateCcw,House,Sparkles,Trophy} from 'lucide-react';
import type {Round,RoundWinner,Ticket} from './engine';
import {RoundNumberChart} from './match-history';

type ResultRound=Omit<Round,'members'|'order'|'status'>&{
 members:{id:string;name?:string;avatar?:string;count:number}[];
 tickets:Ticket[];
 called:number[];
};
type Props={
 round:ResultRound;playerId?:string;busy:boolean;celebration:ReactNode;
 renderTicket:(ticket:Ticket,index:number,readOnly:boolean)=>ReactNode;
 onHome:()=>void;onAgain:()=>void;
};

export function RoundResult({round,playerId,busy,celebration,renderTicket,onHome,onAgain}:Props){
 const winners:RoundWinner[]=round.winners?.length?round.winners:round.winner?[round.winner]:[];
 const groups=winners.reduce<RoundWinner[]>((list,winner)=>{
  const existing=list.find(item=>item.id===winner.id);
  if(existing)existing.payout+=winner.payout;
  else list.push({...winner});
  return list;
 },[]);
 const called=new Set(round.called);
 const winningTickets=new Map(winners.map(winner=>[winner.ticket.id,winner.ticket]));
 const ownTickets=round.tickets.map(ticket=>winningTickets.get(ticket.id)||ticket);
 const personalPayout=groups.find(winner=>winner.id===playerId)?.payout||0;
 function xpFor(id:string,tickets?:Ticket[]){
  if(round.xpEarned&&id in round.xpEarned)return round.xpEarned[id];
  if(!round.xpSettled)return undefined;
  if(round.members.length<2||tickets?.every(ticket=>ticket.disqualified))return 0;
  const count=round.members.find(member=>member.id===id)?.count||0;
  const passCount=(round.passMembers||[]).filter(member=>member===id).length;
  const spending=round.mode==='event'?0:round.price*Math.max(0,count-passCount);
  return Math.max(spending,groups.find(winner=>winner.id===id)?.payout||0);
 }
 const personalXp=playerId?xpFor(playerId,ownTickets):undefined;
 const totals=ownTickets.map(ticket=>{
  const numbers=ticket.cells.flat().filter((value):value is number=>value!==null);
  const cleared=numbers.filter(number=>ticket.marks.includes(number)&&(called.has(number)||ticket.powers.includes(number))).length;
  return {ticket,cleared,remaining:numbers.length-cleared};
 });
 return <div className="round-result">
  <section className="winner panel victory-stage">
   {winners.length>0&&celebration}
   <div className="victory-trophy"><Trophy size={57}/></div>
   <p className="eyebrow">{winners.length?'MAGICAL HOUSEE!':round.cancelledAt?'EVENT ROUND CANCELLED':'ROUND COMPLETE'}</p>
   <h1>{groups.length>1?'The house is shared!':groups.length===1?`${groups[0].name} takes the house!`:round.cancelledAt?'Event round cancelled':'No winner this round'}</h1>{round.cancelledAt&&<p>Your reserved Event Passes have been returned.</p>}
   {groups.length>0&&<div className="victory-winners">{groups.map(winner=>{
    const xp=xpFor(winner.id);
    return <div className="victory-player" key={winner.id}>
     <div className="victory-crown-avatar"><Crown size={25}/><span><PlayerAvatar value={winner.avatar}/></span></div>
     <h2>{winner.name}</h2>
     {winner.title&&<span className="earned-title">{winner.title}</span>}
     <div className="victory-rewards"><div><Coins/><strong>+{winner.payout.toLocaleString('en-IN')}</strong><small>Game Coins won</small></div>{xp!==undefined&&<div><Sparkles/><strong>+{xp.toLocaleString('en-IN')}</strong><small>XP earned</small></div>}</div>
    </div>
   })}</div>}
  </section>
  {!!winners.length&&<section className="result-section panel">
   <h2>{winners.length===1?'Winning ticket':'Winning tickets'}</h2>
   {winners.map((winner)=><div className="result-winning-ticket" key={winner.ticket.id}><div className="result-ticket-caption"><b>{winner.name}</b><span>+{winner.payout} coins</span></div>{renderTicket(winner.ticket,winner.ticketNumber!==undefined?winner.ticketNumber-1:ownTickets.findIndex(ticket=>ticket.id===winner.ticket.id),true)}</div>)}
  </section>}
  <section className="result-section panel">
   <h2>Your performance</h2>
   <div className="result-personal-stats">
    <div><strong>{ownTickets.length}</strong><span>Tickets played</span></div>
    <div><strong>{totals.reduce((sum,ticket)=>sum+ticket.cleared,0)}</strong><span>Numbers cleared</span></div>
    <div><strong>{totals.reduce((sum,ticket)=>sum+ticket.remaining,0)}</strong><span>Numbers remaining</span></div>
    <div><strong>{personalPayout.toLocaleString('en-IN')}</strong><span>Coins won</span></div>
    <div><strong>{personalXp===undefined?'—':personalXp.toLocaleString('en-IN')}</strong><span>XP earned</span></div>
   </div>
   {totals.map(({ticket,remaining},index)=><div className="result-personal-ticket" key={ticket.id}>
    <div><b>Ticket {String(index+1).padStart(2,'0')}</b><span>{ticket.disqualified?'Disqualified':winningTickets.has(ticket.id)?'Winning ticket':`${remaining} remaining`}</span></div>
    {renderTicket(ticket,index,true)}
   </div>)}
  </section>
  <details className="result-section result-details panel">
   <summary>View round details</summary>
   <p className="result-match-id">Match ID <b>{round.id}</b></p>
   <h3>Number chart</h3><RoundNumberChart called={round.called}/>
   <h3>Recall order</h3><ol className="history-recall-order">{round.called.map((number,index)=><li key={number}><span>{index+1}</span><b>{number}</b></li>)}</ol>
   {groups.length>1&&<><h3>Shared winners</h3><ul>{groups.map(winner=><li key={winner.id}>{winner.name} · {winner.payout} coins</li>)}</ul></>}
  </details>
  <div className="result-actions"><button className="outline" disabled={busy} onClick={onHome}><House size={20}/>Return Home</button><button className="gold" disabled={busy} onClick={onAgain}><RotateCcw size={20}/>Play Again</button></div>
 </div>;
}
