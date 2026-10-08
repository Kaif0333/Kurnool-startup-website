import { publicMediaUrl } from "@/lib/media/url";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { demoEvents, type Person, type PublicEvent } from "./demo";

type RecordValue = Record<string, unknown>;

function record(value: unknown): RecordValue | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as RecordValue : null;
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function dateParts(startsAt: string, endsAt: string, timezone: string) {
  const safeZone = timezone || "UTC";
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const dateLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "long", day: "numeric", month: "long", timeZone: safeZone,
  }).format(start);
  const day = new Intl.DateTimeFormat("en-IN", { day: "2-digit", timeZone: safeZone }).format(start);
  const month = new Intl.DateTimeFormat("en-IN", { month: "short", timeZone: safeZone }).format(start).toUpperCase();
  const year = new Intl.DateTimeFormat("en-IN", { year: "numeric", timeZone: safeZone }).format(start);
  const formatTime = (date: Date) => new Intl.DateTimeFormat("en-IN", {
    hour: "numeric", minute: "2-digit", hour12: true, timeZone: safeZone,
  }).format(date);
  return { dateLabel, day, month, year, time: `${formatTime(start)} – ${formatTime(end)}` };
}

function profileFromHost(value: unknown, role: string): Person | null {
  const profile = record(value);
  const handle = text(profile?.handle);
  const name = text(profile?.display_name);
  if (!profile || !handle || !name) return null;
  const participationRoles = Array.isArray(profile.participation_roles)
    ? profile.participation_roles.filter((item): item is string => typeof item === "string")
    : [];
  return {
    name,
    handle,
    role: participationRoles[0] || role || "Community host",
    avatar: publicMediaUrl(text(profile.avatar_path)) || "/brand/kurnool-startup-logo.png",
    bio: text(profile.bio),
  };
}

function mediaUrls(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map(record)
    .filter((item): item is RecordValue => item !== null)
    .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0))
    .map((item) => ({ kind: text(item.kind), url: publicMediaUrl(text(item.storage_path)) }))
    .filter((item): item is { kind: string; url: string } => Boolean(item.url));
}

function mapEvent(value: unknown, hostsByEvent: Map<string, Person[]>): PublicEvent | null {
  const event = record(value);
  if (!event) return null;
  const slug = text(event.slug);
  const title = text(event.title);
  const startsAt = text(event.starts_at);
  const endsAt = text(event.ends_at);
  if (!slug || !title || !startsAt || !endsAt) return null;

  const dates = dateParts(startsAt, endsAt, text(event.timezone, "UTC"));
  const assets = mediaUrls(event.event_media);
  const cover = assets.find((item) => item.kind === "cover")?.url ?? assets[0]?.url ?? "/brand/kurnool-startup-logo.png";
  const gallery = assets.map((item) => item.url);
  if (!gallery.length) gallery.push(cover);
  const description = text(event.description, "More details will be shared by the host.");

  return {
    id: text(event.id),
    slug,
    title,
    ...dates,
    venue: text(event.venue_name, "Venue to be shared"),
    location: text(event.public_location, "Kurnool, India"),
    capacity: typeof event.capacity === "number" ? event.capacity : 0,
    registered: null,
    cover,
    gallery,
    summary: description.length > 170 ? `${description.slice(0, 167).trimEnd()}…` : description,
    description,
    tags: ["Community", "In person"],
    hosts: hostsByEvent.get(text(event.id)) ?? [],
  };
}

export async function getPublicEvents(): Promise<readonly PublicEvent[]> {
  if (!hasSupabaseEnv()) return demoEvents;
  const supabase = await createClient();
  const { data: eventRows, error } = await supabase
    .from("events")
    .select("id, slug, title, description, starts_at, ends_at, timezone, venue_name, public_location, capacity, event_media(storage_path, kind, sort_order)")
    .eq("publication_status", "published")
    .eq("moderation_status", "clear")
    .is("cancelled_at", null)
    .gte("ends_at", new Date().toISOString())
    .order("starts_at", { ascending: true });

  if (error || !eventRows) return [];
  const eventIds = eventRows.map((event) => event.id);
  const hostsByEvent = new Map<string, Person[]>();
  if (eventIds.length) {
    const { data: hostRows } = await supabase
      .from("event_hosts")
      .select("event_id, role, profiles!event_hosts_user_id_fkey(handle, display_name, avatar_path, bio, participation_roles)")
      .in("event_id", eventIds);
    for (const host of hostRows ?? []) {
      const person = profileFromHost(host.profiles, text(host.role, "Host"));
      if (person) hostsByEvent.set(host.event_id, [...(hostsByEvent.get(host.event_id) ?? []), person]);
    }
  }

  return eventRows.map((event) => mapEvent(event, hostsByEvent)).filter((event): event is PublicEvent => event !== null);
}

export async function getPublicEvent(slug: string) {
  return (await getPublicEvents()).find((event) => event.slug === slug);
}
