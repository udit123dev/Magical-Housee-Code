'use client';
import {useState} from 'react';
import {Download,CalendarDays,FileSpreadsheet} from 'lucide-react';
const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
const preceding=(n:number)=>new Date(Date.parse(today()+'T00:00:00Z')-(n-1)*86400000).toISOString().slice(0,10);
const sheets=['Daily Summary','Regular Matches','Event Matches','Player Performance','Ticket Verification','Wallet Transactions','Player Growth & Rewards'];
export function AdminMatchExport({token}:{token:string}){
 const [from,setFrom]=useState(()=>preceding(7)),[to,setTo]=useState(today),[busy,setBusy]=useState(false),[lifetimeBusy,setLifetimeBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const [mode,setMode]=useState('all'),[player,setPlayer]=useState(''),[report,setReport]=useState('complete'),[selected,setSelected]=useState<number[]>(sheets.map((_,i)=>i));
 const preset=(n:number)=>{setFrom(preceding(n));setTo(today());setNotice('');setError('');};
 async function download(){
  setBusy(true);setNotice('');setError('');
  try{
   const parts:Record<string,Uint8Array>={};
   let budget=31;
   async function fetchRange(first:string,last:string):Promise<void>{
    const params=new URLSearchParams({from:first,to:last,mode,player:player.trim(),sheets:(report==='complete'?sheets.map((_,i)=>i):selected).join(',')});
    const response=await fetch('/api/admin-match-export?'+params,{headers:{Authorization:`Bearer ${token}`}});
    if(response.status===413&&first<last&&budget>0){
     budget--;
     const dayMs=86400000, start=Date.parse(first), end=Date.parse(last);
     const middle=start+Math.floor((end-start)/dayMs/2)*dayMs;
     const asDate=(time:number)=>new Date(time).toISOString().slice(0,10);
     await fetchRange(first,asDate(middle));
     await fetchRange(asDate(middle+dayMs),last);
     return;
    }
    if(!response.ok){
     const data=await response.json() as {error?:string};
     throw Error(data.error||'Export failed.');
    }
    parts[`Magical-Housee-Report-${first}-to-${last}.xlsx`]=new Uint8Array(await response.arrayBuffer());
   }
   await fetchRange(from,to);
   const names=Object.keys(parts);
   let file:Uint8Array=parts[names[0]];
   let filename=names[0];
   if(names.length>1){
    const {zipSync}=await import('fflate');
    file=zipSync(parts,{level:0});
    filename=`Magical-Housee-Report-${from}-to-${to}.zip`;
   }
   const href=URL.createObjectURL(new Blob([file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength) as ArrayBuffer]));
   const link=document.createElement('a');
   link.href=href;link.download=filename;document.body.appendChild(link);link.click();link.remove();
   setTimeout(()=>URL.revokeObjectURL(href),30000);
   setNotice(names.length>1?`Report downloaded in ${names.length} Excel files. Each workbook contains totals for its own dates.`:'Excel report downloaded.');
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}
 }
 async function downloadLifetime(){setLifetimeBusy(true);setNotice('');setError('');try{const params=new URLSearchParams({player:player.trim()});const r=await fetch('/api/admin-lifetime-report?'+params,{headers:{Authorization:`Bearer ${token}`}});if(!r.ok){const d=await r.json() as {error?:string};throw Error(d.error||'Lifetime export failed.');}const href=URL.createObjectURL(await r.blob());const link=document.createElement('a');link.href=href;link.download=`Magical-Housee-Lifetime-Players-${today()}.xlsx`;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),30000);setNotice('Lifetime player match report downloaded.');}catch(e){setError((e as Error).message);}finally{setLifetimeBusy(false);}}
 return <section className="panel admin-export"><div className="admin-export-title"><span className="admin-export-icon"><FileSpreadsheet size={25}/></span><div><h2>Selected-date report</h2><p>Matches, player performance &amp; wallet · Excel</p></div></div><div className="admin-export-presets" aria-label="Quick date range">{[[1,'Today'],[7,'Last 7 days'],[30,'Last 30 days']].map(([n,label])=><button type="button" key={n} className={'outline small '+(from===preceding(Number(n))&&to===today()?'selected':'')} onClick={()=>preset(Number(n))}>{label}</button>)}</div><div className="admin-export-dates"><label>From date<input type="date" value={from} max={to||today()} onChange={e=>setFrom(e.target.value)}/></label><label>To date<input type="date" value={to} min={from} onChange={e=>setTo(e.target.value)}/></label></div><div className="admin-export-filters"><label>Match type<select value={mode} onChange={e=>setMode(e.target.value)}><option value="all">All matches</option><option value="regular">Regular matches</option><option value="event">Event matches</option></select></label><label>Player ID (optional)<input inputMode="numeric" maxLength={16} placeholder="All players" value={player} onChange={e=>setPlayer(e.target.value.replace(/\D/g,''))}/></label><label>Report type<select value={report} onChange={e=>setReport(e.target.value)}><option value="complete">Complete report · 7 worksheets</option><option value="selected">Choose worksheets</option></select></label>{report==='selected'&&<div className="admin-export-sheets" role="group" aria-label="Select worksheets">{sheets.map((title,i)=><label key={title}><input type="checkbox" checked={selected.includes(i)} onChange={()=>setSelected(old=>old.includes(i)?old.filter(x=>x!==i):[...old,i])}/>{title}</label>)}</div>}</div><p className="admin-export-note"><CalendarDays size={16}/> India time (IST). Wallet entries and registrations use their own dates; match filters apply to match data. Large date ranges may download as a ZIP of Excel files. Some older wallet records may be unavailable.</p><button type="button" className="gold admin-export-download" disabled={busy||!from||!to||from>to||(player.length>0&&player.length<12)||(report==='selected'&&!selected.length)} onClick={()=>void download()}><Download size={20}/>{busy?'Preparing Excel…':report==='complete'?'Download Selected-date Report':'Download Selected Worksheets'}</button><div className="admin-lifetime-export"><div><h3>Full history · Lifetime player matches</h3><p>Since joining, across all match types. Ignores From/To dates; optional Player ID still applies.</p></div><button type="button" className="gold admin-export-download" disabled={lifetimeBusy||(player.length>0&&player.length<12)} onClick={()=>void downloadLifetime()}><Download size={20}/>{lifetimeBusy?'Preparing lifetime report…':'Download Lifetime Match Counts'}</button></div>{error&&<p role="alert" className="admin-export-error">{error}</p>}{notice&&<p role="status">{notice}</p>}</section>;
}
