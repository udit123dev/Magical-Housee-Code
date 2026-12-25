/* Each next level requires 50 additional XP more than the previous level.
   Lifetime XP and event-pass crediting are independent of cosmetic levels. */
export function xpForLevel(level:number){
 const steps=Math.max(0,Math.floor(level)-1);
 return 100*steps+25*steps*(steps-1);
}
export function playerLevel(xp:number){
 const total=Number.isFinite(xp)?Math.max(0,xp):0;
 let level=Math.max(1,Math.floor((Math.sqrt(5625+100*total)-75)/50)+1);
 while(xpForLevel(level+1)<=total)level++;
 while(level>1&&xpForLevel(level)>total)level--;
 return level;
}
export function levelProgress(xp:number){
 const total=Number.isFinite(xp)?Math.max(0,xp):0;
 const level=playerLevel(total),start=xpForLevel(level),next=xpForLevel(level+1),needed=next-start;
 const earned=total-start;
 return{level,start,next,earned,needed,remaining:Math.max(0,next-total),percent:Math.min(100,earned/needed*100)};
}
