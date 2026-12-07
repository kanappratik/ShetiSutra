/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  async rewrites() {
    const gw = (process.env.INTERNAL_GATEWAY_URL || "http://gateway:8080").replace(/\/$/, "");
    return [
      {
        source: "/api/:path*",
        destination: `${gw}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
