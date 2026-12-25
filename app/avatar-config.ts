import {playerLevel,xpForLevel} from './player-level';
export const skinTones=['#f6d0ad','#e5aa79','#c88b5d','#a96843','#805032','#573623'];
export const hairColors=['#21161b','#56321f','#875338','#c28a45','#d1baa0','#73314a'];
export const eyeColors=['#39251e','#895a34','#365d59','#416b9a','#454452'];
export const avatarChoices={
 build:['Classic','Soft silhouette'],skin:['Fair','Warm','Golden','Tan','Brown','Deep'],
 face:['Oval','Round','Square','Heart'],hair:['Short','Side part','Curly','Long','Braided','Buzz cut'],
 hairColor:['Black','Dark brown','Chestnut','Golden','Silver','Burgundy'],
 eyes:['Brown','Hazel','Green','Blue','Slate'],beard:['None','Stubble','Moustache','Full beard'],
 outfit:['Casual','Traditional','Formal','Royal blazer','Magical cape','Champion'],
 accessory:['None','Round glasses','Square glasses','Gold earrings','Golden crown']
} as const;
export type AvatarKey=keyof typeof avatarChoices;
export type AvatarConfig=Record<AvatarKey,number>;
export type AvatarProgress={xp:number;wins:number};
export const avatarKeys=Object.keys(avatarChoices) as AvatarKey[];
export const defaultAvatar:AvatarConfig={build:0,skin:1,face:0,hair:1,hairColor:0,eyes:0,beard:0,outfit:0,accessory:0};
export const legacyAvatars=['🌟','🦊','🐼','🦁','🐱','🦋'];
export const encodeAvatar=(value:AvatarConfig)=>'mh1:'+avatarKeys.map(key=>value[key]).join('.');
export function decodeAvatar(value:unknown):AvatarConfig|null{
 if(typeof value!=='string'||!/^mh1:[0-9](\.[0-9]){8}$/.test(value))return null;
 const parts=value.slice(4).split('.').map(Number);
 if(parts.length!==avatarKeys.length)return null;
 const config={...defaultAvatar};
 for(let i=0;i<avatarKeys.length;i++){const key=avatarKeys[i];if(parts[i]>=avatarChoices[key].length)return null;config[key]=parts[i];}
 return config;
}
export function avatarRequirement(key:AvatarKey,index:number):{xp?:number;wins?:number;label:string}|null{
 if(key==='outfit'&&index===3)return{xp:500,label:'500 lifetime XP'};
 if(key==='outfit'&&index===4)return{xp:1000,label:'1,000 lifetime XP'};
 if(key==='outfit'&&index===5)return{wins:50,label:'50 wins'};
 if(key==='accessory'&&index===4)return{wins:10,label:'10 wins'};
 return null;
}
export function isAvatarChoiceUnlocked(key:AvatarKey,index:number,progress:AvatarProgress){
 const req=avatarRequirement(key,index);
 return !req||(req.xp===undefined||progress.xp>=req.xp)&&(req.wins===undefined||progress.wins>=req.wins);
}
export function avatarAllowed(value:unknown,progress:AvatarProgress){
 const character=decodeCharacter(value);if(character!==null)return characterUnlocked(character,progress);
 if(typeof value==='string'&&legacyAvatars.includes(value))return true;
 const config=decodeAvatar(value);
 return !!config&&avatarKeys.every(key=>isAvatarChoiceUnlocked(key,config[key],progress));
}
export function avatarNeedsWinCheck(value:unknown){
 const character=decodeCharacter(value);if(character!==null)return !!animeCharacters[character].wins;
 const config=decodeAvatar(value);
 return !!config&&(config.accessory===4||config.outfit===5);
}

/* Original character collection. Old avatar codes remain readable for existing profiles. */
export const animeCharacters:ReadonlyArray<{name:string;description:string;color:string;xp?:number;wins?:number;level?:number}>= [
 {name:'Fire Warrior',description:'Fearless spirit',color:'#ed7037'},
 {name:'Thunder Fighter',description:'Lightning fast',color:'#f1ce57'},
 {name:'Ice Mage',description:'Cool and calm',color:'#8de6ff'},
 {name:'Shadow Ninja',description:'Silent strategy',color:'#baa2ff'},
 {name:'Royal Swordsman',description:'Royal champion',color:'#ffce73',xp:500},
 {name:'Golden Empress',description:'Grace and victory',color:'#f9db81',wins:10},
 {name:'Dragon Guardian',description:'Legendary strength',color:'#91dfa2',xp:1000},
 {name:'Mystic Sorceress',description:'Master of magic',color:'#d5a7ff',wins:50},
 {name:'Emerald Knight',description:'Guardian of the arena',color:'#97d4aa',level:7},
 {name:'Crimson Rogue',description:'Fearless tactician',color:'#f79094',level:8},
 {name:'Sapphire Sentinel',description:'Unshaken defender',color:'#9fc1fc',level:9},
 {name:'Moon Archer',description:'Precision of the moon',color:'#c7ddfa',level:10},
 {name:'Sun Paladin',description:'Radiant courage',color:'#ffe391',level:12},
 {name:'Frost Queen',description:'Majesty of winter',color:'#b9e9ff',level:14},
 {name:'Phantom Prince',description:'Shadow royalty',color:'#cfb0ff',level:16},
 {name:'Rose Enchantress',description:'Grace and enchantment',color:'#ffadb9',level:18},
 {name:'Celestial Monarch',description:'Ruler of the cosmos',color:'#c1d2ff',level:20},
 {name:'Storm Oracle',description:'Voice of the tempest',color:'#89e4d7',level:23},
 {name:'Phoenix Emperor',description:'Flame of a legend',color:'#ffba78',level:26},
 {name:'Astral Sovereign',description:'Celestial mastery',color:'#e6bdff',level:30},
];
export function decodeCharacter(value:unknown):number|null{
 if(typeof value!=='string'||!/^mh2:(?:[0-9]|[1-9][0-9])$/.test(value))return null;
 const index=Number(value.slice(4));return index<animeCharacters.length?index:null;
}
export const encodeCharacter=(index:number)=>'mh2:'+index;
export function characterIndex(value:unknown):number{
 const index=decodeCharacter(value);
 if(index!==null)return index;
 const old=decodeAvatar(value);
 if(old)return (old.build*2+old.hair)%4;
 const legacy=legacyAvatars.indexOf(String(value));
 return [0,3,2,0,2,1][legacy]??0;
}
export function characterUnlocked(index:number,progress:AvatarProgress){
 const item=animeCharacters[index];
 return !!item&&(item.xp===undefined||progress.xp>=item.xp)&&(item.wins===undefined||progress.wins>=item.wins)&&(item.level===undefined||playerLevel(progress.xp)>=item.level);
}
export const characterRequirement=(index:number)=>animeCharacters[index]?.level!==undefined?'Level '+animeCharacters[index].level+' · '+xpForLevel(animeCharacters[index].level!).toLocaleString('en-IN')+' XP':animeCharacters[index]?.xp!==undefined?animeCharacters[index].xp!.toLocaleString('en-IN')+' lifetime XP':animeCharacters[index]?.wins!==undefined?animeCharacters[index].wins+' wins':null;
export function avatarTitleName(value:unknown,title?:string){return animeCharacters.some(item=>item.name===title)?title!:animeCharacters[characterIndex(value)].name}
export function avatarTitleAllowed(title:unknown,progress:AvatarProgress){
 const index=animeCharacters.findIndex(item=>item.name===title);
 return index>=0&&characterUnlocked(index,progress);
}
export function avatarTitleNeedsWinCheck(title:unknown){return animeCharacters.some(item=>item.name===title&&!!item.wins)}
