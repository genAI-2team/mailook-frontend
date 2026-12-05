// R2 공개 도메인. 값이 없거나 주소 형식이 아니면 r2.dev 패턴만 쓴다.
function hostOf(url) {
  try {
    return url ? new URL(url).hostname : null;
  } catch {
    return null;
  }
}
const r2PublicHost = hostOf(process.env.R2_PUBLIC_URL);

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
  // 옷 사진은 백엔드가 주는 R2 공개 주소(imageUrl)를 그대로 쓴다.
  // r2.dev 주소는 아래 패턴으로, 직접 연결한 도메인을 쓰면 .env.local의 R2_PUBLIC_URL로 허용한다.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.r2.dev", pathname: "/clothes/**" },
      ...(r2PublicHost ? [{ protocol: "https", hostname: r2PublicHost, pathname: "/clothes/**" }] : []),
    ],
  },
};

export default nextConfig;
