import Link from "next/link";
import { ArrowRight, CalendarDays, CircleCheck, ShieldCheck, UsersRound } from "lucide-react";
import { BrandMark } from "@/components/site-header";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { reviewAdminApplication, reviewContentSubmission } from "./actions";

type Metrics = { active_users: number; pending_admin_applications: number; upcoming_events: number; flagged_events: number };
type Relation<T> = T | T[] | null;
type PersonReference = { display_name: string | null; handle: string | null };
type Application = { id: string; reason: string; created_at: string; profiles: Relation<PersonReference>; geo_nodes: Relation<{ name: string; slug: string }> };
type SubmissionRecord = { id: string; title?: string; name?: string; description: string | null; created_at: string; publication_status: "pending_review"; profiles: Relation<PersonReference> };
type SubmissionKind = "event" | "startup" | "group";
type ReviewItem = { id: string; kind: SubmissionKind; title: string; description: string | null; createdAt: string; status: string; author?: PersonReference };

export const metadata = { title: "Super-admin" };

function firstRelation<T>(relation: Relation<T>): T | undefined {
  return Array.isArray(relation) ? relation[0] : relation ?? undefined;
}

function toReviewItem(kind: SubmissionKind, item: SubmissionRecord): ReviewItem {
  return { id: item.id, kind, title: item.title ?? item.name ?? "Untitled submission", description: item.description, createdAt: item.created_at, status: item.publication_status, author: firstRelation(item.profiles) };
}

async function getAdminData(): Promise<{ metrics: Metrics; pendingContent: number; applications: Application[]; reviewItems: ReviewItem[] } | null> {
  if (!hasSupabaseEnv()) return null;
  try {
    const supabase = await createClient();
    const [metricsResult, pendingContentResult, applicationsResult, eventsResult, startupsResult, groupsResult] = await Promise.all([
      supabase.rpc("get_super_admin_metrics"),
      supabase.rpc("get_pending_content_review_count"),
      supabase.from("admin_applications").select("id, reason, created_at, profiles:applicant_id(display_name, handle), geo_nodes:requested_geo_id(name, slug)").eq("status", "pending").order("created_at", { ascending: true }),
      supabase.from("events").select("id, title, description, created_at, publication_status, profiles:owner_id(display_name, handle)").eq("publication_status", "pending_review").order("created_at", { ascending: true }),
      supabase.from("organizations").select("id, name, description, created_at, publication_status, profiles:created_by(display_name, handle)").eq("publication_status", "pending_review").order("created_at", { ascending: true }),
      supabase.from("community_groups").select("id, name, description, created_at, publication_status, profiles:owner_id(display_name, handle)").eq("publication_status", "pending_review").order("created_at", { ascending: true }),
    ]);
    if (metricsResult.error || pendingContentResult.error || applicationsResult.error || eventsResult.error || startupsResult.error || groupsResult.error || !metricsResult.data?.[0]) return null;
    const reviewItems = [
      ...(eventsResult.data as SubmissionRecord[]).map((item) => toReviewItem("event", item)),
      ...(startupsResult.data as SubmissionRecord[]).map((item) => toReviewItem("startup", item)),
      ...(groupsResult.data as SubmissionRecord[]).map((item) => toReviewItem("group", item)),
    ].sort((left, right) => new Date(left.createdAt).valueOf() - new Date(right.createdAt).valueOf());
    return { metrics: metricsResult.data[0] as Metrics, pendingContent: pendingContentResult.data ?? 0, applications: (applicationsResult.data ?? []) as Application[], reviewItems };
  } catch {
    return null;
  }
}

function SubmissionLabel({ kind }: { kind: SubmissionKind }) {
  const Icon = kind === "event" ? CalendarDays : kind === "startup" ? CircleCheck : UsersRound;
  return <span className="moderation-kind"><Icon size={15} /> {kind}</span>;
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string }> }) {
  const [{ error, message }, data] = await Promise.all([searchParams, getAdminData()]);
  if (!data) return <main className="dashboard-page"><div className="container dashboard-header"><BrandMark light={false} /><Link href="/dashboard" className="text-link">Your dashboard <ArrowRight size={16} /></Link></div><div className="container dashboard-main"><span className="eyebrow">Protected workspace</span><h1 className="display">This room is<br />for stewards.</h1><p style={{ maxWidth: 590, color: "var(--muted)", lineHeight: 1.6, marginTop: 26 }}>Super-admin access is checked against live database roles, never a browser flag. Connect Supabase and sign in with an active super-admin account to view platform operations.</p><Link className="button button-dark" style={{ marginTop: 28 }} href="/dashboard">Return to your dashboard</Link></div></main>;

  const stats = [
    ["Active accounts", data.metrics.active_users],
    ["Content awaiting review", data.pendingContent],
    ["Pending steward applications", data.metrics.pending_admin_applications],
    ["Upcoming published events", data.metrics.upcoming_events],
    ["Flagged events", data.metrics.flagged_events],
  ];

  return <main className="dashboard-page"><div className="container dashboard-header"><BrandMark light={false} /><div style={{ display: "flex", alignItems: "center", gap: 12 }}><ShieldCheck size={19} color="var(--terracotta)" /><span className="microtype">Super-admin</span></div></div><div className="container dashboard-main"><div className="dashboard-intro"><div><span className="eyebrow">Platform operations</span><h1 className="display">Keep the room<br />worth keeping.</h1></div><p>Accounts, content, and local stewardship all stay inside the same database authorization boundary. Decisions are durable, scoped, and visible to the right people.</p></div>{error && <p className="form-error" role="alert">{error}</p>}{message && <p className="form-success" role="status">{message}</p>}<div className="dashboard-grid"><section className="dashboard-panel"><h2>Today&apos;s picture</h2>{stats.map(([label, value]) => <div className="stat-row" key={label as string}><span>{label}</span><b>{value}</b></div>)}</section><aside className="dashboard-callout"><span className="eyebrow">Review carefully</span><h2>Every local decision has a boundary.</h2><p>Publish community work with context. Approve geographic roles only when the person and place genuinely fit.</p><a className="button button-primary" style={{ marginTop: 12 }} href="#content-review">Open review queue <ArrowRight size={18} /></a></aside></div><section id="content-review" className="admin-queue"><div className="admin-queue-heading"><div><span className="eyebrow">Submission queue</span><h2 className="display">The work waiting<br />to enter the room.</h2></div><p>{data.reviewItems.length ? "Review the purpose, description, and person behind each submission before it becomes public." : "There are no event, startup, or group submissions waiting right now."}</p></div>{data.reviewItems.length > 0 && <div className="moderation-queue">{data.reviewItems.map((item) => <article className="moderation-item" key={`${item.kind}-${item.id}`}><div className="moderation-item-meta"><SubmissionLabel kind={item.kind} /><span>Awaiting review</span><time>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(item.createdAt))}</time></div><div className="moderation-item-content"><h3>{item.title}</h3><p>{item.description || "No additional description was supplied."}</p><small>Submitted by {item.author?.display_name ?? item.author?.handle ?? "Community member"}</small></div><form action={reviewContentSubmission} className="moderation-review"><input type="hidden" name="submissionId" value={item.id} /><input type="hidden" name="kind" value={item.kind} /><label className="form-field"><span>Review note <small>(optional)</small></span><textarea name="note" maxLength={1500} placeholder="A clear, respectful decision record." /></label><div><button className="button button-primary" name="decision" value="publish">Publish</button><button className="button admin-reject" name="decision" value="reject">Decline</button></div></form></article>)}</div>}</section><section id="applications" className="admin-queue"><div className="admin-queue-heading"><div><span className="eyebrow">Stewardship queue</span><h2 className="display">Local power,<br />granted with care.</h2></div><p>{data.applications.length ? "Read the local intent, verify the connection, then make the smallest useful geographic grant." : "Nothing is waiting for a stewardship decision right now."}</p></div>{data.applications.map((application) => { const applicant = firstRelation(application.profiles); const geography = firstRelation(application.geo_nodes); return <article className="admin-application" key={application.id}><div className="admin-applicant"><span className="microtype">Requested scope</span><h3>{geography?.name ?? "Unknown place"}</h3><p>{applicant?.display_name ?? applicant?.handle ?? "Community member"}</p><small>Applied {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(application.created_at))}</small></div><div className="admin-reason"><span className="microtype">Their reason</span><p>{application.reason}</p></div><form action={reviewAdminApplication} className="admin-review"><input type="hidden" name="applicationId" value={application.id} /><label className="form-field"><span>Decision note <small>(optional)</small></span><textarea name="note" maxLength={1500} placeholder="Leave a concise, respectful record." /></label><div><button className="button button-primary" name="decision" value="approve">Approve scoped role</button><button className="button admin-reject" name="decision" value="reject">Decline</button></div></form></article>; })}</section></div></main>;
}
