import {env} from 'cloudflare:workers';
import type {Player} from './engine';

type EncryptedContact={version:1;iv:string;ciphertext:string};
type StoredPlayer=Player&{privateContact?:EncryptedContact};
const encode=(value:Uint8Array)=>btoa(String.fromCharCode(...value));
const decode=(value:string)=>Uint8Array.from(atob(value),character=>character.charCodeAt(0));
const encoder=new TextEncoder();
const decoder=new TextDecoder();
let cachedKey:Promise<CryptoKey>|undefined;
let cachedSecret:string|undefined;

function key(){
 const secret=(env as unknown as Record<string,string|undefined>).PLAYER_CONTACT_ENCRYPTION_KEY;
 if(!secret)throw Error('Protected player storage is unavailable.');
 if(secret!==cachedSecret){
  const bytes=decode(secret);
  if(bytes.length!==32)throw Error('Protected player storage is unavailable.');
  cachedSecret=secret;
  cachedKey=crypto.subtle.importKey('raw',bytes,{name:'AES-GCM'},false,['encrypt','decrypt']);
 }
 return cachedKey!;
}

function contacts(player:Player){return {email:player.email,phone:player.phone,mobileNumber:player.mobileNumber};}

export async function readStoredPlayer(raw:string):Promise<Player>{
 const {privateContact,...player}=JSON.parse(raw) as StoredPlayer;
 if(!privateContact)return player;
 if(privateContact.version!==1)throw Error('Protected player storage is unavailable.');
 const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(privateContact.iv),additionalData:encoder.encode(player.id)},await key(),decode(privateContact.ciphertext));
 return {...player,...JSON.parse(decoder.decode(plaintext))};
}

export function hasUnencryptedContact(raw:string){
 const stored=JSON.parse(raw) as StoredPlayer;
 return !!(stored.email||stored.phone||stored.mobileNumber);
}

export async function writeStoredPlayer(player:Player,previousRaw?:string,previousPlain?:string):Promise<string>{
 const {email,phone,mobileNumber,...publicData}=player;
 if(!email&&!phone&&!mobileNumber)return JSON.stringify(publicData);
 const contact=JSON.stringify(contacts(player));
 const previous=previousRaw?JSON.parse(previousRaw) as StoredPlayer:undefined;
 if(previous?.privateContact&&previousPlain&&JSON.stringify(contacts(JSON.parse(previousPlain) as Player))===contact){
  return JSON.stringify({...publicData,privateContact:previous.privateContact});
 }
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(player.id)},await key(),encoder.encode(contact));
 return JSON.stringify({...publicData,privateContact:{version:1,iv:encode(iv),ciphertext:encode(new Uint8Array(ciphertext))}});
}
