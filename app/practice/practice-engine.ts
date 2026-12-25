import {makeTicket,shuffle,type Ticket} from '../engine';
export type PracticeMode='guided'|'quick';
export type PracticeRound={
 mode:PracticeMode;ticket:Ticket;order:number[];count:number;marks:number[];
 correctAttempts:number;incorrectAttempts:number;missed:number[];started:number;ended?:number;
 message:string;feedback:'neutral'|'good'|'bad';
};
export const numbersOf=(ticket:Ticket)=>ticket.cells.flat().filter((n):n is number=>n!==null);
export function createPractice(mode:PracticeMode,now=Date.now()):PracticeRound{
 const ticket=makeTicket(),numbers=numbersOf(ticket),all=Array.from({length:90},(_,i)=>i+1);
 const order=mode==='guided'?shuffle([...numbers,...shuffle(all.filter(n=>!numbers.includes(n))).slice(0,12)]):shuffle(all);
 const round:PracticeRound={mode,ticket,order,count:1,marks:[],correctAttempts:0,incorrectAttempts:0,missed:[],started:now,message:'',feedback:'neutral'};
 return {...round,message:callMessage(round)};
}
export const calledNumbers=(r:PracticeRound)=>r.order.slice(0,r.count);
export function callMessage(r:PracticeRound){
 const current=r.order[r.count-1];
 if(r.mode==='quick')return 'Listen to the call and check your ticket.';
 return numbersOf(r.ticket).includes(current)?`Find ${current} on your ticket and tap it to mark it.`:`${current} is not on your ticket. Wait for the next number.`;
}
export function advancePractice(r:PracticeRound):PracticeRound{
 if(r.ended!==undefined||r.count>=r.order.length)return r;
 const last=r.order[r.count-1];
 const missed=numbersOf(r.ticket).includes(last)&&!r.marks.includes(last)&&!r.missed.includes(last)?[...r.missed,last]:r.missed;
 const next={...r,count:r.count+1,missed,feedback:'neutral' as const};
 return {...next,message:callMessage(next)};
}
export function markPractice(r:PracticeRound,n:number):PracticeRound{
 if(r.ended!==undefined||!numbersOf(r.ticket).includes(n))return r;
 if(r.marks.includes(n))return {...r,marks:r.marks.filter(m=>m!==n),message:`${n} unmarked.`,feedback:'neutral'};
 if(!calledNumbers(r).includes(n))return {...r,incorrectAttempts:r.incorrectAttempts+1,message:`${n} hasn’t been called yet. Wait for the caller.`,feedback:'bad'};
 const marks=[...r.marks,n],remaining=15-marks.length;
 return {...r,marks,correctAttempts:r.correctAttempts+1,feedback:'good',message:remaining===0?'All 15 numbers cleared! Tap MAGICAL HOUSEE!':remaining<=3?`Correct! Only ${remaining} number${remaining===1?'':'s'} remaining.`:`Correct! ${n} marked.`};
}
export function claimPractice(r:PracticeRound,now=Date.now()):PracticeRound{
 if(r.ended!==undefined)return r;
 const called=calledNumbers(r),numbers=numbersOf(r.ticket),uncalled=numbers.filter(n=>!called.includes(n)),unmarked=numbers.filter(n=>called.includes(n)&&!r.marks.includes(n));
 if(uncalled.length||unmarked.length)return {...r,feedback:'bad',message:[uncalled.length?`${uncalled.length} ticket number${uncalled.length===1?' has':'s have'} yet to be called.`:'',unmarked.length?`Called but not marked: ${unmarked.join(', ')}.`:'','Keep playing and try again.'].filter(Boolean).join(' ')};
 return {...r,ended:now,feedback:'good',message:'Practice completed!'};
}
export const practiceAccuracy=(r:PracticeRound)=>r.correctAttempts+r.incorrectAttempts?Math.round(100*r.correctAttempts/(r.correctAttempts+r.incorrectAttempts)):0;
