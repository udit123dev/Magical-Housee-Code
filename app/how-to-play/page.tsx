import Link from 'next/link';
import type { Metadata } from 'next';
import {HomeAd} from '../home-ad';

export const metadata: Metadata = {
  title: 'How to play | Magical Housee',
  description: 'Learn the Magical Housee rules, ticket claims, virtual coins, private rooms, powers, and Event Passes.',
};

export default function HowToPlay() {
  return <main className="guide-page">
    <nav className="guide-nav"><Link href="/" prefetch={false}>← Magical Housee</Link><a href="/about">About</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav>
    <header><p className="eyebrow">THE GAME GUIDE</p><h1>How to play Magical Housee</h1><p>Magical Housee is an online number game. Follow the called numbers, mark the matching numbers on your tickets, and claim a completed ticket in the round.</p></header>
    <section><h2>Practice Mode</h2><p>Learn with a guided ticket or play a free solo practice round.</p><a className="gold" href="/practice">Open Practice Mode</a></section>
    <section><h2>1. Choose a table and tickets</h2><p>Sign in, pick Online Play, Play with Powers, or a private room, then choose how many tickets to take. A ticket has 15 numbers arranged in three rows. The ticket price is shown before you join, and the total is deducted from your virtual Game Coins when you enter a round. Room hosts set the room’s ticket price and per-player ticket limit; guests see those fixed rules before joining.</p></section>
    <section><h2>2. Follow the caller</h2><p>The caller starts with numbers shared by two or more tickets, then calls numbers found on just one ticket. If the round continues, numbers on no ticket come last. Each group is shuffled and each number can be called only once. The current number and recent calls appear above the tickets. Tap a matching number on your ticket to mark it; tap it again if you need to undo the mark. You can check the remaining-number board during the round.</p></section>
    <section><h2>3. Claim your ticket</h2><p>When all 15 numbers on a ticket are completed, tap <strong>MAGICAL HOUSEE!</strong> to submit your claim. The game checks the ticket against the numbers called when your claim reaches the server. It then ends the round at that call. If other valid tickets were also completed by the same called number, those tickets share the virtual coin pool. The player who submits the valid claim appears first in the result; tapping first does not take another eligible ticket’s share.</p><p>Marking a number before it is called does not make that number valid. A false claim disqualifies that ticket. If every ticket you hold is disqualified, you can return home without waiting for the other players to finish.</p></section>
    <section><h2>Power games</h2><p>Each ticket has one power. It can complete one uncalled number when your ticket has only one or two numbers left, and you keep the full virtual-coin prize. If one number remains, mark it and press MAGICAL HOUSEE! The complete ticket is checked before a winner is declared.</p></section>
    <section><h2>Events and Event Passes</h2><p>Event times, modes, round prizes, and ticket limits appear in Events. Each event ticket requires one Event Pass, so a player entering with three tickets uses three passes. You can earn a pass for every 100 Player XP and may receive one from the daily spin. The admin sets a fixed virtual Game Coin prize for each event round. While an event is live, new regular online, power, and room rounds pause; rounds already underway can finish. Players choose whether to join each new event round.</p></section>
    <section><h2>Coins, rewards, and safety</h2><p>Game Coins, Player XP, and Event Passes are virtual game items with no cash value. A new profile receives welcome coins. The daily calendar, daily spin, and weekly challenges can add virtual rewards under the rules shown in the app. Your coin history lists ticket entry, wins, spin rewards, and other coin changes. In eligible rounds with at least one opponent, earn XP equal to your ticket spend or your round payout, whichever is higher. If five players each spend 10 coins and one wins the 50-coin pool, the winner earns 50 XP and the other players earn 10 XP each.</p><p>The game does not offer cash prizes, withdrawals, or purchases. If you have a question about a claim, include the game ID and approximate time when you contact us. You can inspect past tickets, the winning ticket, and the numbers called in your game history.</p></section>
    <section><h2>What happens when you claim?</h2>
      <dl>
        <dt><strong>Rejected claim</strong></dt>
        <dd>Your ticket shows 15 marks, but 54 has yet to be called. In a normal round, this claim disqualifies that ticket. You can learn how claims are checked in <a href="/practice">Practice Mode</a> without losing a ticket.</dd>
        <dt><strong>Valid claim</strong></dt>
        <dd>The caller announces 54. With all 15 numbers called and marked, the claim passes. Check that every ticket number has been called and marked before submitting.</dd>
        <dt><strong>Shared win</strong></dt>
        <dd>Two eligible tickets both finish when the caller announces 54. If the prize pool is 100 Game Coins, each ticket gets 50 coins, even when only one player submits the claim.</dd>
      </dl>
    </section>
    <section><h2>Playing with friends</h2><p>To start a private room, choose Play in Rooms, set its ticket price and ticket limit, then share the room link or game ID with your friends. Each guest joins with their own profile before the host starts the round. At least two distinct players are needed in every multiplayer round. Automatic rounds begin their countdown once an opponent joins. A room ticket can be refunded only while the room is waiting to start. Once the round starts, the ticket remains in that round.</p><p>The game keeps a shared caller for everyone in the same round. If your connection pauses, reopen the round to catch up with its called-number chart before marking and claiming. The server’s called numbers, rather than the sound heard on a particular phone, determine whether a claim is valid.</p></section>
    <section><h2>Reviewing a finished round</h2><p>Open your profile and expand Your game history. Select a round to see the numbers called, the winning ticket, and the tickets you purchased. The result also shows why a ticket was disqualified when that information was recorded. This lets you check a result against the same called-number sequence used by the game.</p><p>If the display on your phone disagrees with the result, send the game ID and approximate time to <a href="mailto:magicalhousee.1@gmail.com">magicalhousee.1@gmail.com</a>. Those details help us find the exact round without asking you to share a password or sign-in code.</p></section>
    <section><h2>Reconnecting to a room</h2>
      <p>If you already bought a room ticket, reopen Magical Housee and sign in to the same profile to resume the active round. Use the caller display and remaining numbers board to catch up. Check your existing ticket before trying to enter another room.</p>
    </section>
    <HomeAd/>
    <footer><Link href="/" prefetch={false}>Play Magical Housee</Link><a href="/about">About and contact</a><a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Use</a></footer>
  </main>;
}
