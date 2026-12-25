'use client';
import {DeleteAccountOption} from './account-deletion';
import {useEffect,useState,type CSSProperties} from 'react';
import {Check,ChevronLeft,Lock,Copy} from 'lucide-react';
import {CharacterPortrait,PlayerAvatar} from './avatar-art';
import {playerLevel,levelProgress} from './player-level';
import {animeCharacters,characterIndex,encodeCharacter,characterUnlocked,characterRequirement,avatarTitleName,type AvatarProgress} from './avatar-config';

export function AvatarCustomizer({value,onChange,progress}:{value:string;onChange:(value:string)=>void;progress:AvatarProgress}){
 const selectedIndex=characterIndex(value);
 const chosen=animeCharacters[selectedIndex];const level=levelProgress(progress.xp);const unlocked=animeCharacters.filter((_,i)=>characterUnlocked(i,progress)).length;const next=animeCharacters.find((c,i)=>c.level&&!characterUnlocked(i,progress));
 return <div className="mh-character-gallery">
  <section className="mh-character-feature" style={{'--character-accent':chosen.color} as CSSProperties}>
   <div className="mh-character-feature-art"><CharacterPortrait index={selectedIndex}/></div>
   <div><small>YOUR CHARACTER</small><h3>{chosen.name}</h3><p>{chosen.description}</p><span>{characterUnlocked(selectedIndex,progress)?'Ready to play':'Locked character'}</span></div>
  </section>
  <div className="mh-character-level-progress"><div><b>Level {level.level}</b><small>{level.remaining.toLocaleString("en-IN")} XP to Level {level.level+1}</small></div><div className="profile-xp-track"><i style={{width:level.percent+"%"}}/></div>{next&&<small>Next level character: {next.name} · Level {next.level}</small>}</div><div className="mh-character-gallery-title"><h3>Choose your character</h3><small>{unlocked} / {animeCharacters.length} unlocked</small></div>
  <div className="mh-character-grid" role="group" aria-label="Choose your anime character">{animeCharacters.map((character,index)=>{
   const available=characterUnlocked(index,progress),selected=index===selectedIndex;
   return <button type="button" key={character.name} aria-pressed={selected} disabled={!available} className={'mh-character-card '+(selected?'selected':'')} style={{'--character-accent':character.color} as CSSProperties} onClick={()=>onChange(encodeCharacter(index))}>
    <div className="mh-character-card-art"><CharacterPortrait index={index}/>{!available&&<span className="mh-character-locked"><Lock size={15}/></span>}{available&&selected&&<span className="mh-character-selected"><Check size={15}/></span>}</div>
    <b>{character.name}</b><small>{available?(selected?'Selected':'Available'):characterRequirement(index)}</small>
   </button>
  })}</div>
  <p className="mh-character-note">Original Magical Housee character collection. Earn XP and wins to unlock more characters.</p>
 </div>;
}
type EditablePlayer={id:string;publicId?:string;name:string;avatar:string;email?:string;phone?:string;mobileNumber?:string;joinedAt?:number;lifetimeXp?:number;playerXp:number;selectedTitle?:string;unlockedTitles?:string[]};
export function EditPlayerProfile({player,token,busy,onCancel,onSave,onLogout}:{player:EditablePlayer;token:string;busy:boolean;onCancel:()=>void;onLogout:()=>void;onSave:(value:{name:string;avatar:string;mobileNumber:string;title:string})=>Promise<boolean>}){
 const [name,setName]=useState(player.name),[avatar,setAvatar]=useState(encodeCharacter(characterIndex(player.avatar))),[mobileNumber,setMobileNumber]=useState(player.mobileNumber||''),[title,setTitle]=useState(avatarTitleName(player.avatar,player.selectedTitle)),[wins,setWins]=useState(0),[copied,setCopied]=useState(false);
 const [section,setSection]=useState<'avatar'|'details'|'title'>('avatar');
 const xp=player.lifetimeXp??player.playerXp??0;
 useEffect(()=>{const controller=new AbortController();fetch('/api/profile-stats',{headers:{Authorization:'Bearer '+token},signal:controller.signal}).then(r=>{if(!r.ok)throw Error();return r.json() as Promise<{wins:number}>}).then(data=>{if(!controller.signal.aborted)setWins(data.wins||0)}).catch(()=>{});return()=>controller.abort()},[token,player.id]);
 return <form className="mh-edit-profile" onSubmit={async e=>{e.preventDefault();await onSave({name,avatar,mobileNumber,title})}}>
  <header className="mh-edit-header"><button type="button" className="outline" onClick={onCancel}><ChevronLeft size={20}/> Back</button><h2>Edit Profile</h2><span/></header>
  <div className="mh-editor-player"><span className="avatar"><PlayerAvatar value={avatar}/></span><div><strong>{name||'Your character'}</strong><small>Level {playerLevel(xp)} · {xp.toLocaleString('en-IN')} lifetime XP</small></div></div>
  <div className="mh-edit-tabs" role="group" aria-label="Profile editor sections">{([['avatar','Avatar'],['details','Details'],['title','Title']] as const).map(([key,label])=><button key={key} type="button" className={section===key?'active':''} aria-pressed={section===key} onClick={()=>setSection(key)}>{label}</button>)}</div>
  <div className="mh-edit-scroll">
   {section==='avatar'?<AvatarCustomizer value={avatar} onChange={value=>{setAvatar(value);setTitle(avatarTitleName(value));}} progress={{xp,wins}}/>:section==='details'?<div className="mh-personal-fields">
    <label>Display name<input required maxLength={30} value={name} onChange={e=>setName(e.target.value)}/></label>
    <label>Verified email<input readOnly value={player.email||'Not available'}/></label>
    <label>Mobile number (optional)<input type="tel" inputMode="tel" maxLength={14} value={mobileNumber} onChange={e=>setMobileNumber(e.target.value)} placeholder="10-digit Indian mobile number"/></label>
    {player.phone&&<small>Verified phone: {player.phone}</small>}
    <label>Date of joining<input readOnly value={player.joinedAt?new Date(player.joinedAt).toLocaleDateString('en-IN',{dateStyle:'medium',timeZone:'Asia/Kolkata'}):'14 Nov 2026'}/></label>
    <label>Player ID<div className="mh-player-id"><input readOnly value={player.publicId||"Assigning…"}/><button type="button" className="outline small" disabled={!player.publicId} onClick={async()=>{try{await navigator.clipboard.writeText(player.publicId||"");setCopied(true)}catch{setCopied(false)}}}><Copy size={15}/>{copied?'Copied':'Copy'}</button></div></label>
    <DeleteAccountOption token={token} onLogout={onLogout}/>
    </div>:<div className="mh-title-options"><h3>Choose your character title</h3>{animeCharacters.map((character,index)=>{const available=characterUnlocked(index,{xp,wins});return <button key={character.name} type="button" disabled={!available} className={title===character.name?'selected':''} aria-pressed={title===character.name} onClick={()=>setTitle(character.name)}><span className="mh-title-portrait"><CharacterPortrait index={index}/></span><span className="mh-title-name">{character.name}{!available&&<small>{characterRequirement(index)}</small>}</span>{available?(title===character.name?<Check size={16}/>:null):<Lock size={16}/>}</button>})}<p>Character titles unlock with the corresponding avatar reward.</p></div>}
  </div>
  <footer className="mh-edit-actions"><button type="button" className="outline" onClick={onCancel}>Cancel</button><button className="gold" disabled={busy||!name.trim()}>{busy?'Saving…':'Save Changes'}</button></footer>
 </form>;
}

