import type { MetadataRoute } from "next";
import { getPublicEvents } from "@/lib/content/public-events";
import { getPublicGroups, getPublicPeople, getPublicStartups } from "@/lib/content/public-directory";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "https://kurnool.community";
  const now = new Date();
  const [events, startups, groups, people] = await Promise.all([getPublicEvents(), getPublicStartups(), getPublicGroups(), getPublicPeople()]);
  const staticPaths = ["", "/events", "/discover", "/startups", "/groups", "/community", "/stories", "/about", "/privacy"];
  return [
    ...staticPaths.map((path) => ({ url: `${base}${path}`, lastModified: now, changeFrequency: (path === "/events" || path === "/community" ? "weekly" : "monthly") as "weekly" | "monthly", priority: path === "" ? 1 : .7 })),
    ...events.map((event) => ({ url: `${base}/events/${event.slug}`, lastModified: now, changeFrequency: "weekly" as const, priority: .8 })),
    ...startups.map((startup) => ({ url: `${base}/startups/${startup.slug}`, lastModified: now, changeFrequency: "monthly" as const, priority: .7 })),
    ...groups.map((group) => ({ url: `${base}/groups/${group.slug}`, lastModified: now, changeFrequency: "weekly" as const, priority: .7 })),
    ...people.map((person) => ({ url: `${base}/people/${person.handle}`, lastModified: now, changeFrequency: "monthly" as const, priority: .6 })),
  ];
}
