import type { NextConfig } from "next";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";

// Content version of public/upmans, used in resized-art URLs so browsers may keep them for a year.
const artDir = "public/upmans";
const artHash = createHash("sha256");
for (const file of readdirSync(artDir).sort()) artHash.update(file).update(readFileSync(artDir + "/" + file));

const nextConfig: NextConfig = {
  env: { UPMAN_ART_VERSION: artHash.digest("hex").slice(0, 16) },
  async headers() {
    // Decorations only (no player art); filenames are not hashed, so keep a week and refresh in the background.
    const cache = [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }];
    return ["/v30/:file*", "/worlds/:file*", "/cloud-decorations/:file*", "/garticdle/share-background.webp"].map(source => ({ source, headers: cache }));
  },
  outputFileTracingIncludes: { "/api/upman-art/*": ["./private/upman-art/garticupman.png", "./public/upmans/*"], "/api/admin/workspace/artwork": ["./public/upmans/*", "./private/upman-art/garticupman.png"] },
  images: {
    // Authenticated media must be requested by the browser with its session,
    // never fetched without cookies or retained in the shared image optimizer cache.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.public.blob.vercel-storage.com",
        pathname: "/upmans/**",
        search: "",
      },
      {
        protocol: "https",
        hostname: "**.public.blob.vercel-storage.com",
        pathname: "/artworks/**",
        search: "",
      },
      {
        protocol: "https",
        hostname: "**.public.blob.vercel-storage.com",
        pathname: "/profile-cosmetics/**",
        search: "",
      },
      {
        protocol: "https",
        hostname: "**.public.blob.vercel-storage.com",
        pathname: "/upman-submissions/**",
        search: "",
      },
      {
        protocol: "https",
        hostname: "e4pburhj5wrv8agh.public.blob.vercel-storage.com",
        pathname: "/personal-profile-backgrounds/**",
        search: "",
      },
    ],
  },
};

export default nextConfig;
