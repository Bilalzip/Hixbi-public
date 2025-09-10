import type { NextConfig } from "next";

const nextConfig: NextConfig = {
     
  experimental: {
    serverComponentsExternalPackages: ["pdf-parse"],
  },
    allowedDevOrigins: [
      'https://ed7fb6f69be1.ngrok-free.app', 
    ],
  
};

export default nextConfig;
