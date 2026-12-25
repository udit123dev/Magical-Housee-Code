import {called,type Round} from './engine';

export function storedMatchEntry(round:Round,playerId:string){
 const purchasedTickets=round.members[playerId]||[];
 const rawWinners=round.winners?.length?round.winners:round.winner?[round.winner]:[];
 const winners=rawWinners.map(winner=>{
  const index=(round.members[winner.id]||[]).findIndex(t=>t.id===winner.ticket.id);
  return {...winner,ticketNumber:index>=0?index+1:winner.ticketNumber};
 });
 const won=winners.some(w=>w.id===playerId);
 const payout=winners.filter(w=>w.id===playerId).reduce((sum,w)=>sum+w.payout,0);
 const passCount=(round.passMembers||[]).filter(id=>id===playerId).length;
 const spent=round.mode==='event'?0:round.price*Math.max(0,purchasedTickets.length-passCount);
 return {id:round.id,date:round.ended??round.created,mode:round.mode,price:round.price,
  tickets:purchasedTickets.length,purchasedTickets,called:called(round),prizeCoins:round.prizeCoins,
  winner:winners[0]?.name,winners,winnerTicket:winners[0]?.ticket||null,payout,won,spent,passCount,
  xp:round.xpEarned?.[playerId],outcome:won?'won':winners.length?'lost':'none',
  allDisqualified:purchasedTickets.length>0&&purchasedTickets.every(ticket=>ticket.disqualified)};
}
export type StoredMatchEntry=ReturnType<typeof storedMatchEntry>;
export function matchSummary(entry:StoredMatchEntry){
 const {id,date,mode,price,tickets,prizeCoins,winner,payout,won,spent,passCount,xp,outcome,allDisqualified,winners}=entry;
 return {id,date,mode,price,tickets,prizeCoins,winner,payout,won,spent,passCount,xp,outcome,allDisqualified,winnerNames:winners.map(w=>w.name).filter((name,index,all)=>all.indexOf(name)===index)};
}
