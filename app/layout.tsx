import type { Metadata, Viewport } from "next";
import "./globals.css";
import InstallPrompt from "./install-prompt";

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#6b0b16" };

export const metadata: Metadata = {
  title: "Magical Housee",
  description: "Play Magical Housee with friends in private rooms, power rounds and events using virtual coins.",
  openGraph: {
    type: "website",
    siteName: "Magical Housee",
    title: "Magical Housee",
    description: "Join your friends for a free game of Magical Housee.",
    images: [{url: "https://magicalhousee.com/referral-preview.jpg", width: 512, height: 512, alt: "Magical Housee app icon"}],
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Magical Housee" },
  other: {
    "facebook-domain-verification": "cxaziz7f09v8883wyz9at7da0v22im",
    "google-adsense-account": "ca-pub-7276895430751544",
  },
  icons: {
    icon: "/app-icon.png",
    shortcut: "/app-icon.png",
    apple: "/app-icon-square.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" style={{ backgroundColor: "#230005" }}>
      <head><script dangerouslySetInnerHTML={{__html:"try{if(sessionStorage.getItem('magical-housee-active-round')==='1')document.documentElement.classList.add('skip-round-opening')}catch{}"}}/></head>
      <body className="antialiased" style={{ backgroundColor: "#230005" }}><InstallPrompt />{children}</body>
    </html>
  );
}

