'use client';
import Image from 'next/image';

import {useState} from 'react';
import {Coins, Ticket, ArrowRight, Minus, Plus, CheckCircle} from 'lucide-react';

export function RedeemPass({coins,passes,busy,sound,onRedeem}:{coins:number;passes:number;busy:boolean;sound:boolean;onRedeem:(quantity:number)=>Promise<boolean>}) {
  const [quantity,setQuantity]=useState(1);
  const [received,setReceived]=useState(0);
  const maximum=Math.floor(coins/100);
  const selected=Math.min(quantity,Math.max(1,maximum));
  const cost=selected*100;

  async function redeem(){
    setReceived(0);
    let context:AudioContext|undefined;
    if(sound){
      try{context=new AudioContext();void context.resume().catch(()=>{});}catch{}
    }
    const success=await onRedeem(selected);
    if(success){
      setReceived(selected);
      setQuantity(1);
      if(context?.state==='running'){
        const start=context.currentTime;
        [523.25,659.25,783.99,1046.5].forEach((frequency,index)=>{
          const oscillator=context!.createOscillator(), gain=context!.createGain();
          const time=start+index*.095;
          oscillator.type='sine';oscillator.frequency.value=frequency;
          gain.gain.setValueAtTime(0,time);gain.gain.linearRampToValueAtTime(.12,time+.015);gain.gain.exponentialRampToValueAtTime(.001,time+.22);
          oscillator.connect(gain);gain.connect(context!.destination);oscillator.start(time);oscillator.stop(time+.24);
        });
        window.setTimeout(()=>void context?.close(),700);
        return;
      }
    }
    if(context)void context.close();
  }

  const format=(n:number)=>n.toLocaleString('en-IN');
  return <div className="redeem-screen-content">
    <h1>Redeem Event Passes</h1>
    <div className="redeem-balances">
      <div><Coins aria-hidden="true"/><span>Game Coins</span><strong>{format(coins)}</strong></div>
      <div><Ticket aria-hidden="true"/><span>Event Passes</span><strong>{format(passes)}</strong></div>
    </div>
    <div className={'redeem-exchange-art'+(received?' received':'')} key={received ? 'received-'+received : 'idle'} aria-hidden="true">
      <Image unoptimized width={1312} height={1199} src="/gold-coin.png" alt=""/>
      <ArrowRight className="redeem-arrow"/>
      <div className="redeem-silver-ticket"><Ticket/><b>EVENT<br/>PASS</b></div>
      {received>0&&<span className="redeem-art-shine"/>}
    </div>
    <p className="redeem-rate">100 Game Coins = 1 Event Pass</p>
    <div className="redeem-order">
      <div className="redeem-quantity">
        <button className="outline" type="button" aria-label="Decrease passes" disabled={busy||selected<=1} onClick={()=>{setReceived(0);setQuantity(selected-1);}}><Minus/></button>
        <strong>{selected} {selected===1?'Pass':'Passes'}</strong>
        <button className="outline" type="button" aria-label="Increase passes" disabled={busy||selected>=maximum} onClick={()=>{setReceived(0);setQuantity(selected+1);}}><Plus/></button>
      </div>
      <dl>
        <div><dt>Total cost</dt><dd>{format(cost)} Coins</dd></div>
        <div><dt>Remaining coins</dt><dd>{maximum?format(coins-cost):'—'}</dd></div>
        <div><dt>Passes after redemption</dt><dd>{maximum?format(passes+selected):'—'}</dd></div>
      </dl>
      <button className="gold redeem-submit" type="button" disabled={busy||maximum<1} onClick={()=>void redeem()}>{busy?'Redeeming…':`Redeem ${selected} Event ${selected===1?'Pass':'Passes'}`}</button>
      {maximum<1&&<p className="redeem-status">You need at least 100 Game Coins.</p>}
      {received>0&&<p className="redeem-success" role="status"><CheckCircle size={20}/>{received} Event {received===1?'Pass':'Passes'} received!</p>}
    </div>
  </div>;
}
