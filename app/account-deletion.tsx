'use client';
import {useState} from 'react';
import {Trash2} from 'lucide-react';

export function DeleteAccountOption({token,onLogout}:{token:string;onLogout:()=>void}){
 const [open,setOpen]=useState(false),[confirm,setConfirm]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[submitted,setSubmitted]=useState(false),[status,setStatus]=useState('');
 async function checkStatus(){try{const r=await fetch('/api/account-deletion',{headers:{Authorization:'Bearer '+token}});const d=await r.json() as {status?:string};if(r.ok)setStatus(d.status||'');}catch{}}
 async function submit(){setBusy(true);setMessage('');try{const response=await fetch('/api/account-deletion',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({confirmation:confirm})});const result=await response.json() as {error?:string};if(!response.ok)throw Error(result.error||'Could not submit request.');setSubmitted(true);}catch(e){setMessage((e as Error).message);}finally{setBusy(false);}}
 return <section className="profile-deletion"><button type="button" className="profile-delete-trigger" onClick={()=>{setOpen(true);setConfirm('');setMessage('');void checkStatus()}}><Trash2 size={18}/> Delete account</button>{open&&<div className="profile-deletion-overlay" role="dialog" aria-modal="true" aria-labelledby="delete-account-title"><div className="panel profile-deletion-card"><h2 id="delete-account-title">{submitted||status==='Pending deletion'?'Deletion request received':status==='Completed'?'Deletion completed':'Delete your account?'}</h2>{status==='Completed'?<button type="button" className="outline" onClick={()=>setOpen(false)}>Close</button>:submitted||status==='Pending deletion'?<><p>Your request is recorded. Our support team will process it after verifying your account. Your account has not been deleted yet.</p><button type="button" className="gold" onClick={onLogout}>Log out and return home</button><button type="button" className="outline" onClick={()=>setOpen(false)}>Close</button></>:<><p>Deleting your Magical Housee account permanently removes your profile and associated personal data.</p><ul><li>Game Coins and Event Passes</li><li>XP, characters and achievements</li><li>Your personal game history and rewards</li></ul><p>Anonymized round records may be retained for other players. Requests are reviewed by support and cannot be undone after deletion.</p><label>Type DELETE to confirm<input value={confirm} onChange={e=>setConfirm(e.target.value)} autoComplete="off" onKeyDown={e=>{if(e.key==="Enter")e.preventDefault()}} disabled={busy}/></label>{message&&<p role="alert">{message}</p>}<div className="profile-deletion-actions"><button type="button" className="gold" disabled={busy} onClick={()=>setOpen(false)}>Keep account</button><button type="button" className="profile-delete-confirm" disabled={busy||confirm!=='DELETE'} onClick={()=>void submit()}>{busy?'Submitting…':'Request deletion'}</button></div><a href="/delete-account">Account deletion information</a></>}</div></div>}</section>
}
export function AdminDeletionRequests({token}:{token:string}){
 const [requests,setRequests]=useState<{player_id:string;requested_at:number;completed_at?:number}[]|null>(null),[error,setError]=useState('');
 async function complete(playerId:string){
  if(!window.confirm('Confirm that manual deletion, including the authentication account, is complete.'))return;
  try{
   const response=await fetch('/api/account-deletion',{method:'PATCH',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({playerId,confirmed:true})});
   const result=await response.json() as {error?:string};
   if(!response.ok)throw Error(result.error||'Could not record completion.');
   await load();
  }catch(e){setError((e as Error).message);}
 }

 async function load(){setError('');try{const r=await fetch('/api/account-deletion',{headers:{Authorization:`Bearer ${token}`}});const d=await r.json() as {error?:string;requests:{player_id:string;requested_at:number;completed_at?:number}[]};if(!r.ok)throw Error(d.error);setRequests(d.requests);}catch(e){setError((e as Error).message);}}
 return <section className="panel"><h2>Account deletion requests</h2><p>Verify and process requests securely, including removal from Supabase Auth. Do not mark a request as completed until deletion is complete.</p><button type="button" className="outline small" onClick={()=>void load()}>Load requests</button>{error&&<p role="alert">{error}</p>}{requests?.length===0&&<p>No pending requests.</p>}{requests?.map(r=><article key={r.player_id}><b>{r.player_id}</b><p>{new Date(r.requested_at).toLocaleString()} · {r.completed_at?'Completed on '+new Date(r.completed_at).toLocaleString():'Pending deletion'}</p>{!r.completed_at&&<button type="button" className="outline small" onClick={()=>void complete(r.player_id)}>Record completion</button>}</article>)}</section>
}


