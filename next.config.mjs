/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  // instrumentation.ts: starts the Telegram reminder check when the server starts.
  experimental: { instrumentationHook: true },
};
export default nextConfig;
