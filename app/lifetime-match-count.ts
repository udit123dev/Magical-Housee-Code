// Lifetime totals deliberately ignore date filters and count completed non-cancelled matches once per player.
export const playedRoundSql="r.status='finished' AND json_extract(r.data,'$.cancelledAt') IS NULL";
export type LifetimeCount={total:number;regular:number;event:number};
export async function lifetimeMatchCounts(db:D1Database,ids:string[]){
 const byId=new Map<string,LifetimeCount>(Array.from(new Set(ids),id=>[id,{total:0,regular:0,event:0}]));const keys=[...byId.keys()];
 for(let offset=0;offset<keys.length;offset+=80){const part=keys.slice(offset,offset+80);const result=await db.prepare(`SELECT m.player_id,COUNT(*) AS total,SUM(CASE WHEN r.mode='event' THEN 0 ELSE 1 END) AS regular,SUM(CASE WHEN r.mode='event' THEN 1 ELSE 0 END) AS event FROM game_round_members m JOIN game_rounds r ON r.id=m.round_id WHERE m.player_id IN (${part.map(()=>'?').join(',')}) AND ${playedRoundSql} GROUP BY m.player_id`).bind(...part).all<{player_id:string;total:number;regular:number;event:number}>();for(const row of result.results||[])byId.set(row.player_id,{total:Number(row.total)||0,regular:Number(row.regular)||0,event:Number(row.event)||0});}return byId;
}
