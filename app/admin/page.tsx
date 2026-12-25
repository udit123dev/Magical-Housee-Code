import type {Metadata} from 'next';
import Housee from '../ui';

export const metadata: Metadata = {robots: {index: false, follow: false, nosnippet: true}};

export default function Admin(){return <Housee adminApp/>;}
