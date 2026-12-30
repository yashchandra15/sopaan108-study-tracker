import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers(){
    return [{source:'/reset-password/confirm',headers:[
      {key:'Cache-Control',value:'private, no-store'},
      {key:'Referrer-Policy',value:'no-referrer'},
    ]}]
  },
};

export default nextConfig;
