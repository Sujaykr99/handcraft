/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    const base = process.env.API_ORIGIN || process.env.NEXT_PUBLIC_API_URL ||
      (process.env.NODE_ENV === "development" ? "http://localhost:5000" : "https://handart-backend.onrender.com");
    return [{ source: "/api/:path*", destination: base.replace(/\/$/, "") + "/api/:path*" }];
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
    ],
  },
};

module.exports = nextConfig;