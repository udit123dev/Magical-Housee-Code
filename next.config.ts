import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        {key:'X-Content-Type-Options',value:'nosniff'},
        {key:'Referrer-Policy',value:'strict-origin-when-cross-origin'},
        {key:'Content-Security-Policy',value:"object-src 'none'; base-uri 'self'"},
      ],
    },{
      source:'/admin/:path*',
      headers:[
        {key:'X-Frame-Options',value:'DENY'},
        {key:'Content-Security-Policy',value:"frame-ancestors 'none'; object-src 'none'; base-uri 'self'"},
        {key:'Cache-Control',value:'no-store'},
      ],
    },{
      source:'/api/:path*',
      headers:[{key:'Cache-Control',value:'no-store'}],
    }];
  },
};

export default nextConfig;
