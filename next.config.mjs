/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "globals.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  // Cloudflare R2 이미지 접근 허용
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "54eb1de9a193369fe2994a6c587f8e9b.r2.cloudflarestorage.com",
        pathname: "/mailook-images/**",
      },
    ],
  },
};

export default nextConfig;
