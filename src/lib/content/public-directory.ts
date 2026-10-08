import { publicMediaUrl } from "@/lib/media/url";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  demoGroups,
  demoStartups,
  people,
  type Person,
  type PublicGroup,
  type PublicStartup,
} from "./demo";

type RecordValue = Record<string, unknown>;

function record(value: unknown): RecordValue | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as RecordValue : null;
}

function text(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function personFromRow(value: unknown, fallbackRole = "Community member"): Person | null {
  const profile = record(value);
  const handle = text(profile?.handle);
  const name = text(profile?.display_name);
  if (!profile || !handle || !name) return null;
  const roles = Array.isArray(profile.participation_roles)
    ? profile.participation_roles.filter((item): item is string => typeof item === "string")
    : [];
  return {
    name,
    handle,
    role: roles[0] || fallbackRole,
    avatar: publicMediaUrl(text(profile.avatar_path)) || "/brand/kurnool-startup-logo.png",
    bio: text(profile.bio, "A member of the Kurnool startup community."),
  };
}

function media(value: unknown, fallback: string) {
  if (!Array.isArray(value)) return { cover: fallback, gallery: [fallback] };
  const assets = value
    .map(record)
    .filter((item): item is RecordValue => item !== null)
    .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0))
    .map((item) => ({ kind: text(item.kind), url: publicMediaUrl(text(item.storage_path)) }))
    .filter((item): item is { kind: string; url: string } => Boolean(item.url));
  const cover = assets.find((item) => item.kind === "cover")?.url ?? assets.find((item) => item.kind === "logo")?.url ?? assets[0]?.url ?? fallback;
  const gallery = assets.map((item) => item.url);
  if (!gallery.length) gallery.push(cover);
  return { cover, gallery };
}

function policy(value: string) {
  if (value === "approval") return "Approval required";
  if (value === "invite_only") return "Invite only";
  return "Open to join";
}

export async function getPublicPeople(): Promise<readonly Person[]> {
  if (!hasSupabaseEnv()) return people;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("handle, display_name, avatar_path, bio, participation_roles")
    .eq("visibility", "public")
    .eq("account_status", "active")
    .order("display_name", { ascending: true });
  if (error || !data) return [];
  return data.map((profile) => personFromRow(profile)).filter((person): person is Person => person !== null);
}

export async function getPublicPerson(handle: string) {
  if (!hasSupabaseEnv()) return people.find((person) => person.handle === handle);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("handle, display_name, avatar_path, bio, participation_roles")
    .eq("handle", handle.toLowerCase())
    .eq("visibility", "public")
    .eq("account_status", "active")
    .maybeSingle();
  return error ? undefined : personFromRow(data);
}

export async function getPublicStartups(): Promise<readonly PublicStartup[]> {
  if (!hasSupabaseEnv()) return demoStartups;
  const supabase = await createClient();
  const { data: startupRows, error } = await supabase
    .from("organizations")
    .select("id, slug, name, pitch, description, stage, organization_media(storage_path, kind, sort_order)")
    .eq("publication_status", "published")
    .eq("moderation_status", "clear")
    .order("published_at", { ascending: false });
  if (error || !startupRows) return [];

  const startupIds = startupRows.map((startup) => startup.id);
  const teams = new Map<string, Person[]>();
  const groupNames = new Map<string, string[]>();
  if (startupIds.length) {
    const [{ data: memberRows }, { data: groupRows }] = await Promise.all([
      supabase
        .from("organization_members")
        .select("organization_id, role, profiles!organization_members_user_id_fkey(handle, display_name, avatar_path, bio, participation_roles)")
        .in("organization_id", startupIds),
      supabase
        .from("community_groups")
        .select("organization_id, name")
        .in("organization_id", startupIds)
        .eq("publication_status", "published")
        .eq("moderation_status", "clear"),
    ]);
    for (const member of memberRows ?? []) {
      const person = personFromRow(member.profiles, text(member.role, "Team member"));
      if (person) teams.set(member.organization_id, [...(teams.get(member.organization_id) ?? []), person]);
    }
    for (const group of groupRows ?? []) {
      if (group.organization_id) groupNames.set(group.organization_id, [...(groupNames.get(group.organization_id) ?? []), group.name]);
    }
  }

  return startupRows.map((startup) => {
    const assets = media(startup.organization_media, "/brand/kurnool-startup-logo.png");
    return {
      slug: startup.slug,
      name: startup.name,
      stage: startup.stage || "Early stage",
      category: "Community startup",
      ...assets,
      pitch: startup.pitch,
      description: startup.description || startup.pitch,
      team: teams.get(startup.id) ?? [],
      groups: groupNames.get(startup.id) ?? ["Community groups"],
    } satisfies PublicStartup;
  });
}

export async function getPublicStartup(slug: string) {
  return (await getPublicStartups()).find((startup) => startup.slug === slug);
}

export async function getPublicGroups(): Promise<readonly PublicGroup[]> {
  if (!hasSupabaseEnv()) return demoGroups;
  const supabase = await createClient();
  const { data: groupRows, error } = await supabase
    .from("community_groups")
    .select("id, slug, name, summary, description, membership_policy, organization_id, group_media(storage_path, kind, sort_order)")
    .eq("visibility", "public")
    .eq("publication_status", "published")
    .eq("moderation_status", "clear")
    .order("published_at", { ascending: false });
  if (error || !groupRows) return [];

  const groupIds = groupRows.map((group) => group.id);
  const organizationIds = groupRows.flatMap((group) => group.organization_id ? [group.organization_id] : []);
  const members = new Map<string, Person[]>();
  const organizers = new Map<string, Person[]>();
  const organizations = new Map<string, string>();
  const [membersResult, organizationsResult] = await Promise.all([
    groupIds.length
      ? supabase
        .from("group_members")
        .select("group_id, role, profiles!group_members_user_id_fkey(handle, display_name, avatar_path, bio, participation_roles)")
        .in("group_id", groupIds)
      : Promise.resolve({ data: [] }),
    organizationIds.length
      ? supabase.from("organizations").select("id, name").in("id", organizationIds)
      : Promise.resolve({ data: [] }),
  ]);
  for (const member of membersResult.data ?? []) {
    const role = text(member.role, "Member");
    const person = personFromRow(member.profiles, role === "owner" ? "Organizer" : role);
    if (!person) continue;
    members.set(member.group_id, [...(members.get(member.group_id) ?? []), person]);
    if (role === "owner" || role === "organizer") organizers.set(member.group_id, [...(organizers.get(member.group_id) ?? []), person]);
  }
  for (const organization of organizationsResult.data ?? []) organizations.set(organization.id, organization.name);

  return groupRows.map((group) => {
    const assets = media(group.group_media, "/brand/kurnool-startup-logo.png");
    return {
      slug: group.slug,
      name: group.name,
      policy: policy(group.membership_policy),
      ...assets,
      summary: group.summary,
      description: group.description || group.summary,
      members: members.get(group.id) ?? [],
      organizers: organizers.get(group.id) ?? [],
      affiliatedStartups: group.organization_id && organizations.has(group.organization_id) ? [organizations.get(group.organization_id)!] : ["Independent collaborations"],
    } satisfies PublicGroup;
  });
}

export async function getPublicGroup(slug: string) {
  return (await getPublicGroups()).find((group) => group.slug === slug);
}
