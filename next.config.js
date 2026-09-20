/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  async redirects() {
    return [
      {
        source: "/apps/polychora",
        destination: "/",
        permanent: true,
      },
    ];
  },
};

module.exports = nextConfig;
