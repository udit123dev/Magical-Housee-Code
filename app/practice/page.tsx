import type {Metadata} from 'next';
import {PracticeGame} from './practice-game';
export const metadata:Metadata={title:'Practice Mode | Magical Housee',description:'Learn or practice with a free solo Magical Housee ticket. No account or game coins needed.'};
export default function PracticePage(){return <PracticeGame/>;}
