import Link from 'next/link';
export default function Terms() {
  return <main style={{maxWidth:760,margin:'0 auto',padding:'40px 20px 80px',lineHeight:1.6}}>
    <Link href="/" prefetch={false}>← Magical Housee</Link>
    <h1 style={{marginTop:32}}>Terms of Use</h1>
    <p>Last updated: 12 November 2026</p>
    <p>Magical Housee is a number game played with virtual coins. By using the app, you agree to follow the game rules shown in the app and to use your own account.</p>
    <h2>Virtual items</h2>
    <p>Game Coins, Player XP, tickets, and other in-game points have no cash value. They cannot be withdrawn, exchanged for money, gifts, or other real-world prizes, or transferred to another player. Event winners receive only virtual Game Coins through the game. Events do not offer cash or physical prizes.</p>
    <h2>Fair play</h2>
    <p>Do not use automated play, create accounts to exploit referral or streak rewards, interfere with rounds, or attempt to change balances outside the game rules. We may restrict accounts or correct erroneous balances when reasonably necessary to protect the game.</p>
    <h2>Availability and changes</h2>
    <p>We may update game rules, events, and features. Service availability may vary during maintenance or technical problems. We will display material rule changes in the app.</p>
    <h2>Contact</h2>
    <p>For questions about these terms, email <a href="mailto:magicalhousee.1@gmail.com">magicalhousee.1@gmail.com</a>. See our <a href="/privacy">Privacy Policy</a> for information about player data.</p>
  </main>;
}
