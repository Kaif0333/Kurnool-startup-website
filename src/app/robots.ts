import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://kurnool.community";
  return { rules: { userAgent: "*", allow: "/", disallow: ["/dashboard", "/admin", "/onboarding", "/steward"] }, sitemap: `${base}/sitemap.xml` };
}
