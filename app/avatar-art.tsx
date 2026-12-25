'use client';
import {memo} from 'react';
import {animeCharacters,characterIndex} from './avatar-config';

export const CharacterPortrait=memo(function CharacterPortrait({index}:{index:number}){
 const character=animeCharacters[index]||animeCharacters[0];const expanded=index>=8;const cell=expanded?index-8:index;
 return <svg className="mh-avatar-art mh-anime-portrait" viewBox="0 0 100 100" role="img" aria-label={character.name}>
  <image href={expanded?"/avatar-anime-expanded.webp":"/avatar-anime-roster.webp"} x={-(cell%4)*100} y={-Math.floor(cell/4)*100} width="400" height={expanded?300:200} preserveAspectRatio="none"/>
 </svg>;
});
export const PlayerAvatar=memo(function PlayerAvatar({value,fallback='✦'}:{value?:string|null;fallback?:string}){
 return value?<CharacterPortrait index={characterIndex(value)}/>:<>{fallback}</>;
});
