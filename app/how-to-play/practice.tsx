'use client';

import {useState} from 'react';

const rows = [
  [4, null, 23, null, 42, 54, null, 72, null],
  [8, 14, null, 34, null, null, 63, null, 83],
  [null, 18, 27, null, 46, null, 68, null, 89],
];
const calls = [4, 14, 23, 31, 42, 63, 8, 72, 27, 34, 18, 46, 68, 83, 89, 54];
const ticket = rows.flat().filter((number): number is number => number !== null);

export function PracticeTicket() {
  const [count, setCount] = useState(0);
  const [marks, setMarks] = useState<number[]>([]);
  const [message, setMessage] = useState('');
  const called = calls.slice(0, count);

  function loadExample() {
    setCount(calls.length - 1);
    setMarks(ticket.filter(number => number !== 54));
    setMessage('Only 54 remains. Try marking 54 and checking the claim before calling it. Then call 54 and check again.');
  }

  function checkClaim() {
    const early = marks.filter(number => !called.includes(number));
    const missed = ticket.filter(number => called.includes(number) && !marks.includes(number));
    const remaining = ticket.filter(number => !called.includes(number)).length;
    const issues = [
      early.length ? `Marked before being called: ${early.join(', ')}.` : '',
      missed.length ? `Called but not marked: ${missed.join(', ')}.` : '',
      remaining ? `${remaining} ticket numbers still need to be called.` : '',
    ].filter(Boolean);
    setMessage(issues.length ? issues.join(' ') : 'Valid Housee claim. All 15 ticket numbers were called and marked.');
  }

  return <section id="practice" className="guide-practice">
    <h2>Try a practice ticket</h2>
    <p>Call one number at a time. Tap it on your ticket if it appears there. Some calls, such as 31, won’t match. Check your claim anytime to see what’s missing. Practice uses no coins and needs no account.</p>
    <p><button className="outline" type="button" onClick={loadExample}>Try the final-number example</button></p>
    <p role="status"><strong>Current call:</strong> {called.at(-1) ?? 'Waiting for the first call'} · {marks.length}/15 marked</p>
    <div className="ticket-grid" role="group" aria-label="Practice ticket">
      {rows.flat().map((number, index) => number === null
        ? <button key={index} className="blank" disabled aria-hidden="true" />
        : <button key={index} type="button" aria-pressed={marks.includes(number)} className={marks.includes(number) ? 'marked' : ''} onClick={() => {
          setMarks(previous => previous.includes(number) ? previous.filter(mark => mark !== number) : [...previous, number]);
          setMessage('');
        }}>{number}</button>)}
    </div>
    <p><strong>Call history:</strong> {called.join(', ') || 'No numbers called yet'}</p>
    <div style={{display:'flex',flexWrap:'wrap',gap:10}}>
      <button className="gold" type="button" disabled={count >= calls.length} onClick={() => {setCount(count + 1);setMessage('');}}>Call next number</button>
      <button className="outline" type="button" onClick={checkClaim}>Check claim</button>
      <button className="outline" type="button" onClick={() => {setCount(0);setMarks([]);setMessage('');}}>Reset practice</button>
    </div>
    {message && <p role="status">{message}</p>}
  </section>;
}
