'use client';
import {useEffect,useState} from 'react';
import {ChevronDown,Copy,Search,Star,Trophy,Ticket as TicketIcon,Coins} from 'lucide-react';
import type {StoredMatchEntry} from './stored-match-history';

import {type Ticket} from './engine';

function ticketReview(ticket:Ticket,called:number[],winner:boolean){
 const numbers=ticket.cells.flat().filter((number):number is number=>number!==null);
 const atClaim=ticket.disqualified&&ticket.claimCalled?ticket.claimCalled:called;
 const calledSet=new Set(atClaim);
 const unmarked=numbers.filter(number=>!ticket.marks.includes(number));
 const markedBeforeCall=ticket.disqualified&&ticket.claimCalled?numbers.filter(number=>ticket.marks.includes(number)&&!calledSet.has(number)&&!ticket.powers.includes(number)):[];
 const notReached=numbers.filter(number=>!calledSet.has(number)&&!ticket.powers.includes(number));
 let explanation='';
 if(ticket.disqualified){
  const timing=ticket.claimCalled?`At claim, ${atClaim.length} numbers had been recalled. `:'';
  explanation=timing+(unmarked.length?`${unmarked.length} ticket number${unmarked.length===1?' was':'s were'} not marked: ${unmarked.join(', ')}. `:'')+(markedBeforeCall.length?`${markedBeforeCall.length} marked number${markedBeforeCall.length===1?' was':'s were'} not recalled: ${markedBeforeCall.join(', ')}. `:'')+(ticket.claimCalled?'':'This older claim has no saved call snapshot; its original reason is shown below.');
 }else if(winner)explanation='Winning ticket: all required numbers were valid when the round ended.';
 else explanation=(notReached.length?`Round ended before ${notReached.length} ticket number${notReached.length===1?' was':'s were'} recalled: ${notReached.join(', ')}. `:'')+(unmarked.length?`${unmarked.length} ticket number${unmarked.length===1?' was':'s were'} not marked: ${unmarked.join(', ')}. `:'')||'This ticket was not disqualified. Another ticket won the round.';
 return{unmarked:new Set(unmarked),markedBeforeCall:new Set(markedBeforeCall),explanation};
}

export function HistoryTicket({ticket,title,called=[],winner=false}:{ticket:Ticket;title:string;called?:number[];winner?:boolean}){
 const review=ticketReview(ticket,called,winner);
 const marks=Math.min(15,ticket.marks.length);
 return <article className={'ticket history-ticket live-ticket history-modern-ticket'+(winner?' history-winning-ticket':'')+(ticket.disqualified?' disqualified':'')}><div className="ticket-head"><span>{title.toUpperCase().replace(/^TICKET (\d+)$/,(_,n)=>'TICKET '+n.padStart(2,'0'))}</span><div className="live-ticket-progress" role="progressbar" aria-label={title+' marked numbers'} aria-valuemin={0} aria-valuemax={15} aria-valuenow={marks}><i style={{width:marks/15*100+'%'}}/></div><span>{marks} / 15 marked</span></div><div className="ticket-grid">{ticket.cells.flat().map((number,index)=>{const marked=number!==null&&ticket.marks.includes(number),issue=number===null?'':ticket.disqualified&&review.markedBeforeCall.has(number)?'history-error-uncalled':review.unmarked.has(number)?'history-error-unmarked':'';return <button type="button" key={index} disabled className={(number===null?'blank':marked?'marked':'')+' '+issue} title={issue==='history-error-uncalled'?'Marked before recall':issue==='history-error-unmarked'?'Not marked':undefined} aria-label={number===null?'Empty cell':`${number}, ${marked?'marked':'unmarked'}${issue==='history-error-uncalled'?', marked before recall':''}`}>{number!==null&&<>{marked&&<Star className="mark-star" fill="currentColor" aria-hidden="true"/>}<span>{number}</span></>}</button>})}</div><p className={ticket.disqualified?'history-disqualification':'history-ticket-review'}><b>{ticket.disqualified?'Claim problem:':winner?'Result:':'Why it did not win:'}</b> {review.explanation}{ticket.disqualified&&ticket.disqualificationReason&&<small>Recorded reason: {ticket.disqualificationReason}</small>}</p></article>;

}

export function RoundNumberChart({called}:{called:number[]}){
 const numbers=new Set(called);
 return <div className="history-chart" aria-label="Round numbers 1 to 90">{Array.from({length:90},(_,i)=><span key={i} className={numbers.has(i+1)?'called':''} aria-label={`${i+1}${numbers.has(i+1)?' called':' not called'}`}>{i+1}</span>)}</div>;
}

export function RoundHistoryDetails({round,members}:{round:{called?:number[];winner?:{ticket?:Ticket;name?:string;payout?:number}|string;winnerTicket?:Ticket|null;winnerName?:string|null;winners?:{id:string;name:string;ticket:Ticket;payout:number;ticketNumber?:number}[];purchasedTickets?:Ticket[]};members?:{id:string;name:string;tickets:Ticket[]}[]}){
 const called:number[]=round.called||[];
 const winnerTicket:Ticket|null=(round.winner&&typeof round.winner==='object'?round.winner.ticket:undefined)||round.winnerTicket||null;
 const winnerName=(round.winner&&typeof round.winner==='object'?round.winner.name:undefined)||round.winnerName||null;
 const winners:{id:string;name:string;ticket:Ticket;payout:number;ticketNumber?:number}[]=round.winners?.length?round.winners:winnerTicket?[{id:'winner',name:winnerName||'Winner',ticket:winnerTicket,payout:(round.winner&&typeof round.winner==='object'?round.winner.payout:undefined)||0}]:[];
 const winnerIds=new Set(winners.map(winner=>winner.ticket.id));
 const ticketGroups:{id:string;name:string;tickets:Ticket[]}[]=members||[{id:'self',name:'Your purchased tickets',tickets:round.purchasedTickets||[]}];
 return <div className="history-detail"><section className="history-winner"><h3>{winners.length>1?'Winning tickets':'Winning ticket'}</h3>{winners.length?winners.map((winner,index)=><div key={winner.ticket.id}><p><b>{winner.name}</b>{winners.length>1&&` · ${winner.payout} coins`}</p><HistoryTicket ticket={winner.ticket} title={winner.ticketNumber?'Ticket '+String(winner.ticketNumber).padStart(2,'0'):'Winning ticket '+(index+1)} called={called} winner/></div>):<p>No winning ticket in this round.</p>}</section><section><h3>Numbers chart · {called.length} called</h3><RoundNumberChart called={called}/></section><section><h3>Recall order</h3><ol className="history-recall-order">{called.map((number,index)=><li key={index}><span>{index+1}</span><b>{number}</b></li>)}</ol>{!called.length&&<p>No numbers were called.</p>}</section><section><h3>Players’ tickets</h3><p className="history-ticket-legend">Outlined numbers show a ticket problem: red means marked before recall; pale gold means not marked.</p>{ticketGroups.map(member=><div className="history-member" key={member.id}><h4>{member.name} · {member.tickets.length} ticket{member.tickets.length===1?'':'s'}</h4><div className="history-tickets">{member.tickets.map((ticket,index)=><HistoryTicket key={ticket.id} ticket={ticket} title={`Ticket ${index+1}`} called={called} winner={winnerIds.has(ticket.id)}/>)}</div></div>)}</section></div>;
}

function AdminPlayerHistoryRow({round}:{round:StoredMatchEntry}){
 const [open,setOpen]=useState(false);
 return <details className="history-round" onToggle={e=>setOpen(e.currentTarget.open)}><summary><b>{round.id}</b><span>{new Date(round.date).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</span><span>{round.tickets} ticket{round.tickets===1?'':'s'} · {round.mode==='event'?'Event Pass':round.price+' coins each'}</span><strong>{round.payout?'Won '+round.payout+' coins':'Winner: '+(round.winners?.length>1?round.winners.map(w=>w.name).join(', '):round.winner||'None')}</strong></summary>{open&&<RoundHistoryDetails round={{...round,winnerName:round.winner}}/>}</details>;
}
export function PlayerMatchHistory({history}:{history:StoredMatchEntry[]}){
 const [limit,setLimit]=useState(10);
 const newest=[...history].sort((a,b)=>Number(b.date)-Number(a.date));
 return <section className="panel">{newest.length?<><p className="muted">Showing {Math.min(limit,newest.length)} of {newest.length} matches · Full recorded history</p>{newest.slice(0,limit).map(round=><AdminPlayerHistoryRow key={round.id} round={round}/>)}{limit<newest.length&&<button className="outline" onClick={()=>setLimit(v=>v+10)}>Load More</button>}</>:<p className="muted">Your finished games will appear here.</p>}</section>;
}

type HistorySummary=Omit<StoredMatchEntry,'purchasedTickets'|'called'|'winnerTicket'|'winners'>&{winnerNames:string[]};
type PeriodStats={played:number;won:number;lost:number;coinsWon:number};
type HistoryResponse={matches:HistorySummary[];stats:PeriodStats;total:number;hasMore:boolean};
const money=(n:number)=>n.toLocaleString('en-IN');
const displayDate=(date:number)=>new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',hour12:true,timeZone:'Asia/Kolkata'}).format(date);
const historyModes:Record<string,string>={online:'Online Play',power:'Play with Powers',room:'Private Room','room-power':'Power Room',event:'Event'};
function HistoryMatchCard({match,token}:{match:HistorySummary;token:string}){
 const [open,setOpen]=useState(false),[round,setRound]=useState<StoredMatchEntry|null>(null),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0),[copied,setCopied]=useState(false);
 useEffect(()=>{
  if(!open||round)return;
  const controller=new AbortController();
  fetch('/api/match-history?id='+encodeURIComponent(match.id),{headers:{Authorization:'Bearer '+token},signal:controller.signal})
   .then(r=>{if(!r.ok)throw Error('Match unavailable');return r.json() as Promise<{round:StoredMatchEntry}>})
   .then(body=>{if(!controller.signal.aborted)setRound(body.round)})
   .catch(()=>{if(!controller.signal.aborted)setFailed(true)});
  return()=>controller.abort();
 },[open,round,match.id,token,retry]);
 const victory=match.outcome==='won',status=victory?'VICTORY':match.allDisqualified?'DISQUALIFIED':match.outcome==='none'?'NO WINNER':'ROUND LOST';
 return <details className="player-history-card" onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>
   <div className="player-history-card-top"><b className={'history-status '+(victory?'won':match.allDisqualified?'rejected':'neutral')}>{victory?<Trophy size={15}/>:null}{status}</b>{victory&&<strong className="history-reward">+{money(match.payout)} Coins</strong>}</div>
   <div className="player-history-card-date"><b>{historyModes[match.mode]||match.mode}</b><time>{displayDate(match.date)} IST</time></div>
   <div className="player-history-card-meta"><span><TicketIcon size={14}/> {match.tickets} ticket{match.tickets===1?'':'s'}</span><span><Coins size={14}/> {match.mode==='event'?`${match.tickets} Event Pass${match.tickets===1?'':'es'}`:`${money(match.spent)} coins spent`}</span></div>
   {!victory&&match.winnerNames.length>0&&<small className="history-winner-name">Winner: {match.winnerNames.join(', ')}</small>}
   <span className="history-view-details">View Match Details <ChevronDown size={17}/></span>
  </summary>
  {open&&<div className="player-history-expanded">
   <div className="history-id-row"><div><small>Match ID</small><b>{match.id}</b></div><button className="outline small" aria-label="Copy Match ID" onClick={async()=>{try{await navigator.clipboard.writeText(match.id);setCopied(true)}catch{setCopied(false)}}}><Copy size={16}/>{copied?'Copied':'Copy'}</button></div>
   <div className="history-detail-rewards"><span>Coins spent <b>{money(match.spent)}</b></span><span>Coins won <b>{money(match.payout)}</b></span><span>XP earned <b>{match.xp===undefined?'—':money(match.xp)}</b></span></div>
   {failed?<p role="alert">Could not load match details. <button className="outline small" onClick={()=>{setFailed(false);setRetry(v=>v+1)}}>Retry</button></p>:!round?<p role="status">Loading match details…</p>:<RoundHistoryDetails round={{...round,winnerName:round.winner}}/>}
  </div>}
 </details>;
}

export function ProfileMatchHistory({token}:{token:string}){
 const [days,setDays]=useState<7|30>(7),[outcome,setOutcome]=useState('all'),[search,setSearch]=useState(''),[offset,setOffset]=useState(0);
 const [matches,setMatches]=useState<HistorySummary[]>([]),[stats,setStats]=useState<PeriodStats|null>(null),[total,setTotal]=useState(0),[hasMore,setHasMore]=useState(false),[loading,setLoading]=useState(true),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 function reset(){setOffset(0);setMatches([]);setHasMore(false);setLoading(true);setFailed(false)}
 useEffect(()=>{
  const controller=new AbortController();
  const timer=window.setTimeout(()=>{
   setLoading(true);setFailed(false);
   const params=new URLSearchParams({days:String(days),outcome,search,offset:String(offset)});
   fetch('/api/match-history?'+params.toString(),{headers:{Authorization:'Bearer '+token},signal:controller.signal})
    .then(response=>{if(!response.ok)throw Error('History unavailable');return response.json() as Promise<HistoryResponse>})
    .then(body=>{if(controller.signal.aborted)return;setStats(body.stats);setTotal(body.total);setHasMore(body.hasMore);setMatches(previous=>offset===0?body.matches:[...previous,...body.matches.filter(m=>!previous.some(p=>p.id===m.id))]);setLoading(false)})
    .catch(()=>{if(!controller.signal.aborted){setFailed(true);setLoading(false)}});
  },search?250:0);
  return()=>{window.clearTimeout(timer);controller.abort()};
 },[days,outcome,search,offset,token,retry]);
 return <section className="player-history">
  <div className="history-period-options" aria-label="History period">{([7,30] as const).map(value=><button type="button" key={value} aria-pressed={days===value} className={days===value?'active':''} onClick={()=>{if(value!==days){reset();setStats(null);setDays(value)}}}>Last {value} Days</button>)}</div>
  <div className="history-period-stats" aria-label={`Last ${days} days statistics`}>{([['Played','played'],['Won','won'],['Lost','lost'],['Coins Won','coinsWon']] as const).map(([label,key])=><div key={key}><b>{stats?money(stats[key]):'—'}</b><span>{label}</span></div>)}</div>
  <div className="history-filter-options" aria-label="Match results">{[['all','All Matches'],['won','Won'],['lost','Lost'],['none','No Winner']].map(([value,label])=><button type="button" key={value} aria-pressed={outcome===value} className={outcome===value?'active':''} onClick={()=>{if(value!==outcome){reset();setOutcome(value)}}}>{label}</button>)}</div>
  <label className="history-search"><Search size={17}/><input value={search} maxLength={40} placeholder="Search Match ID" aria-label="Search Match ID" onChange={e=>{reset();setSearch(e.target.value)}}/></label>
  <div className="history-list-meta">{loading&&offset===0?'Loading matches…':`${matches.length} of ${total} matches`}</div>
  {matches.map(match=><HistoryMatchCard key={match.id} match={match} token={token}/>)}
  {!loading&&!failed&&!matches.length&&<p className="history-empty">No matching games in the last {days} days.</p>}
  {failed&&<p role="alert">Could not load history. <button className="outline small" onClick={()=>{setFailed(false);setRetry(v=>v+1)}}>Retry</button></p>}
  {hasMore&&<button className="outline history-more" disabled={loading} onClick={()=>setOffset(matches.length)}>{loading?'Loading…':'Load More'}</button>}
  <p className="history-retention-note">Your profile shows matches from the last 30 days.</p>
 </section>;
}
