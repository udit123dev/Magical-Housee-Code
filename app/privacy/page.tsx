import Link from 'next/link';
export default function Privacy() {
  return <main style={{maxWidth:760,margin:'0 auto',padding:'40px 20px 80px',lineHeight:1.6}}>
    <Link href="/" prefetch={false}>← Magical Housee</Link>
    <h1 style={{marginTop:32}}>Privacy Policy</h1>
    <p>Last updated: 15 November 2026</p>
    <p>Magical Housee uses account sign-in to save a player profile and game progress. For questions or privacy requests, contact <a href="mailto:magicalhousee.1@gmail.com">magicalhousee.1@gmail.com</a>.</p>
    <h2>Information we use</h2>
    <p>When you sign in with Google or Facebook, we receive an account identifier and profile information that the provider makes available, such as your name and email address. We store your verified email address and, if the sign-in provider supplies a verified mobile number, that number. We also store your chosen player name and avatar, virtual-coin balance, referrals, game tickets and results, activity needed for event eligibility, and administrative wallet changes. We also process technical information needed to operate and protect the service. We no longer collect UPI IDs; previously saved UPI IDs are removed from game records when the service next processes the stored game state.</p>
    <h2>How we use it</h2>
    <p>We use this information to authenticate players, run game rounds, keep profiles and virtual balances, show rankings, apply event rules, investigate problems, and prevent abuse. You may also enter a mobile number in your profile; this number is not verified. Your sign-in email and any verified or player-entered mobile number are visible to authorized admins for account support. They are not included in public profiles or rankings. Events award only virtual Game Coins and the app does not initiate payments.</p>
    <h2>Service providers</h2>
    <p>Google and Facebook handle their own sign-in screens. Supabase processes player authentication. Our hosting provider processes requests and stores game data. Their handling of information is governed by their own privacy notices where applicable.</p>
    <p>We use Google AdSense to display advertisements on eligible content pages. Google and its partners may use cookies or similar technologies to serve and measure ads, including personalized ads where permitted. See <a href="https://policies.google.com/technologies/ads">Google’s advertising technologies</a> and <a href="https://adssettings.google.com/">Google’s ad settings</a> for more information and controls.</p>
    <h2>Your choices</h2>
    <p>You can stop using the app and sign out. Contact us at the address above to request access to or correction of your player data. To request deletion, use the Delete account option in your profile or visit our <a href="/delete-account">account deletion page</a>. We may retain information where needed for security, dispute resolution, or legal obligations.</p>
    <h2>Changes</h2>
    <p>We may update this policy as the app changes. The latest version will appear on this page with its update date.</p>
  </main>;
}

