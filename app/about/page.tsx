import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import {TelegramLink} from './telegram-link';
import {followLinks} from '../follow-links';

export const metadata: Metadata = {
  title: 'About | Magical Housee',
  description: 'About the Magical Housee online game and how to contact its organizer.',
};



export default function About() {
  return <main className="guide-page">
    <nav className="guide-nav"><Link href="/" prefetch={false}>← Magical Housee</Link><a href="/how-to-play">How to play</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav>
    <header><p className="eyebrow">ABOUT THE HOUSE</p><h1>A place to play Magical Housee together</h1><p>Magical Housee brings the familiar 1–90 number game online with shared tables, private rooms, power rounds, and scheduled events.</p></header>
    <section><h2>What you can do here</h2><p>Join a public round, create a room for friends, follow the live caller, and mark the numbers on your tickets. Your profile keeps your virtual Game Coins, Player XP, and game history. You can review purchased tickets, winners, and called numbers after a round. The <a href="/how-to-play">game guide</a> explains the ticket and claim rules before you play.</p></section>
    <section><h2>How the game is maintained</h2><p>We update rounds and event schedules in the app. When an event is scheduled, its time, mode, ticket price, and participation rules appear in Events. The admin panel manages game operations and does not provide a separate public game or a way for players to send payments.</p></section>
    <section><h2>Contact</h2><p>For game questions, account requests, or problem reports, email <a href="mailto:magicalhousee.1@gmail.com">magicalhousee.1@gmail.com</a>. Please include the approximate round time and game ID when reporting a round issue. Our <a href="/privacy">Privacy Policy</a> explains how player information is used.</p></section>
    <section aria-labelledby="follow-us"><h2 id="follow-us">Follow us</h2><div className="social-links">{followLinks.map(link=>link.icon==='telegram'?<TelegramLink key={link.icon} url={link.href}/>:<a key={link.icon} href={link.href} aria-label={link.label} title={link.label}><Image unoptimized src={"/follow-"+link.icon+".jpg"} width="32" height="32" alt=""/></a>)}</div></section>
    <footer><Link href="/" prefetch={false}>Open the game</Link><a href="/how-to-play">How to play</a><a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Use</a></footer>
  </main>;
}
