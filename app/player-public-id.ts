type Row={player_id:string;public_id:string;joined_at:number};
type PublicPlayer={id:string;publicId?:string;joinedAt?:number};
type Database=D1Database;

/* Assign only missing IDs. A single atomic SQL statement orders existing players
   by their recorded joining timestamp, and breaks ties by original row order.
   Future signups get the next unused ordinal for their Indian calendar date. */
export const allocatePublicIdsSql=`
WITH candidates AS (
 SELECT p.id,p.rowid AS insertion_order,
  COALESCE(NULLIF(json_extract(p.data,'$.joinedAt'),0),
    (SELECT MIN(CAST(json_extract(entry.value,'$.at') AS INTEGER))
      FROM json_each(p.data,'$.coinHistory') entry
      WHERE json_extract(entry.value,'$.reason')='Welcome bonus'),
    CAST(strftime('%s','2026-11-13 18:30:00') AS INTEGER)*1000) AS joined_at
 FROM game_players p
 WHERE NOT EXISTS(SELECT 1 FROM game_player_public_ids existing WHERE existing.player_id=p.id)
), dated AS (
 SELECT id,insertion_order,joined_at,strftime('%d%m%Y',joined_at/1000,'unixepoch','+5 hours','+30 minutes') AS join_day
 FROM candidates
), numbered AS (
 SELECT d.*,
  COALESCE((SELECT MAX(existing.serial) FROM game_player_public_ids existing WHERE existing.join_day=d.join_day),0)
  + ROW_NUMBER() OVER(PARTITION BY d.join_day ORDER BY d.joined_at,d.insertion_order,d.id) AS serial
 FROM dated d
)
INSERT OR IGNORE INTO game_player_public_ids(player_id,public_id,join_day,serial,joined_at)
SELECT id,join_day||printf('%04d',serial),join_day,serial,joined_at FROM numbered
`;

async function findIds(db:Database,ids:string[]){
 const result=new Map<string,Row>();
 for(let offset=0;offset<ids.length;offset+=80){
  const part=ids.slice(offset,offset+80);
  const rows=await db.prepare(`SELECT player_id,public_id,joined_at FROM game_player_public_ids WHERE player_id IN (${part.map(()=>'?').join(',')})`).bind(...part).all();
  for(const row of (rows.results||[]) as Row[])result.set(row.player_id,row);
 }
 return result;
}
export async function attachPublicPlayerIds(db:Database,players:PublicPlayer[]){
 const ids=[...new Set(players.map(p=>p.id))];
 if(!ids.length)return;
 let idsByPlayer=await findIds(db,ids);
 if(idsByPlayer.size<ids.length){
  await db.prepare(allocatePublicIdsSql).run();
  idsByPlayer=await findIds(db,ids);
 }
 for(const player of players){
  const entry=idsByPlayer.get(player.id);
  if(entry){player.publicId=entry.public_id;if(!player.joinedAt)player.joinedAt=entry.joined_at}
 }
}
