import {readJsonBody,RequestInputError} from '../../api-request';
import {env} from 'cloudflare:workers';
import {getPlayerUser} from '../../player-auth';
import {isAdminUser} from '../../admin-access';
import {ensureGameStorage} from '../../game-store';
export const dynamic='force-dynamic';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
async function setup(db:D1Database){await ensureGameStorage(db);await db.prepare('CREATE TABLE IF NOT EXISTS game_deletion_requests (player_id TEXT PRIMARY KEY, requested_at INTEGER NOT NULL)').run();await db.prepare('CREATE TABLE IF NOT EXISTS game_deletion_completed (player_id TEXT PRIMARY KEY, completed_at INTEGER NOT NULL)').run();}
export async function POST(request:Request){try{
 const user=await getPlayerUser(request);if(!user||!user.emailVerified)return reply({error:'Sign in again with your verified account.'},401);if(isAdminUser(user))return reply({error:'Administrator accounts cannot be deleted here.'},403);
 const body=await readJsonBody(request,1024) as {confirmation?:string};if(!body||body.confirmation!=='DELETE')return reply({error:'Type DELETE to confirm.'},400);
 const db=env.DB;if(!db)throw Error("Database unavailable");await setup(db);const link=await db.prepare('SELECT player_id FROM game_auth_links WHERE social_id=?').bind(user.userId).first<{player_id:string}>();const id=link?.player_id||user.userId;
 if(!await db.prepare('SELECT id FROM game_players WHERE id=?').bind(id).first())return reply({error:'Player profile not found.'},404);
 const active=await db.prepare("SELECT r.id FROM game_round_members m JOIN game_rounds r ON r.id=m.round_id WHERE m.player_id=? AND r.status IN ('waiting','playing') LIMIT 1").bind(id).first();if(active)return reply({error:'Leave your waiting room or finish your active round before requesting deletion.'},409);
 await db.prepare('INSERT OR IGNORE INTO game_deletion_requests(player_id,requested_at) VALUES(?,?)').bind(id,Date.now()).run();return reply({requested:true});
 }catch(error){if(error instanceof RequestInputError)return reply({error:error.message},error.status);return reply({error:'Deletion request could not be saved. Please retry or contact support.'},503);}}
export async function GET(request:Request){try{const user=await getPlayerUser(request);if(!user||!user.emailVerified)return reply({error:'Sign in to check your request.'},401);
 const db=env.DB;if(!db)throw Error("Database unavailable");await setup(db);
 const query='SELECT r.player_id,r.requested_at,c.completed_at FROM game_deletion_requests r LEFT JOIN game_deletion_completed c ON c.player_id=r.player_id';
 if(!isAdminUser(user)){
  const row=await db.prepare(query+' WHERE r.player_id=COALESCE((SELECT player_id FROM game_auth_links WHERE social_id=?),?)').bind(user.userId,user.userId).first<{completed_at:number|null}>();
  return reply({status:row?.completed_at?'Completed':row?'Pending deletion':null});
 }
 const rows=await db.prepare(query+' ORDER BY r.requested_at').all();return reply({requests:rows.results||[]});}catch{return reply({error:'Requests unavailable.'},503);}}


export async function PATCH(request:Request){
 try{
  const user=await getPlayerUser(request);if(!user)return reply({error:'Sign in required.'},401);if(!isAdminUser(user))return reply({error:'Admin access required.'},403);
  const body=await readJsonBody(request,1024) as {playerId?:string;confirmed?:boolean};
  if(!body||typeof body.playerId!=='string'||body.confirmed!==true)return reply({error:'Confirm that deletion has been completed.'},400);
  const db=env.DB;if(!db)throw Error('Database unavailable');await setup(db);
  const result=await db.prepare(`INSERT OR IGNORE INTO game_deletion_completed(player_id,completed_at)
   SELECT player_id,? FROM game_deletion_requests
   WHERE player_id=? AND NOT EXISTS(SELECT 1 FROM game_players WHERE id=?)`).bind(Date.now(),body.playerId,body.playerId).run();
  if(!result.meta.changes)return reply({error:'The profile still exists, or the request is already completed or missing.'},409);
  return reply({completed:true});
 }catch(error){if(error instanceof RequestInputError)return reply({error:error.message},error.status);return reply({error:'Could not record completion.'},503);}
}
