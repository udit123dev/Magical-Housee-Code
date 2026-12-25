'use client';

import {useEffect, useRef} from 'react';

const publisher = 'ca-pub-7276895430751544';
const slot = '5358552622';

declare global {
  interface Window { adsbygoogle?: unknown[] }
}

export function HomeAd() {
  const requested = useRef(false);

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    const existing = document.querySelector<HTMLScriptElement>('script[data-housee-adsense]');
    const script = existing ?? document.createElement('script');
    if (!existing) {
      script.async = true;
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publisher}`;
      script.crossOrigin = 'anonymous';
      script.dataset.houseeAdsense = 'true';
      document.head.appendChild(script);
    }
    window.adsbygoogle = window.adsbygoogle || [];
    window.adsbygoogle.push({});
  }, []);

  return <section className="home-ad" aria-label="Advertisement">
    <small>Advertisement</small>
    <ins className="adsbygoogle" style={{display:'block'}} data-ad-client={publisher} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
  </section>;
}
