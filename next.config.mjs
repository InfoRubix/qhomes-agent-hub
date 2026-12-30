/** Next.js settings. */
const nextConfig = {
  // Build to plain HTML, CSS and JS files in out/, so Netlify can serve them
  // without running a server. Firebase does the server-side work.
  output: 'export',
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default nextConfig;
