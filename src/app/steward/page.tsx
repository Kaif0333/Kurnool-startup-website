import Link from "next/link";
import { ArrowRight, CalendarDays, CircleCheck, ShieldCheck, UsersRound } from "lucide-react";
import { BrandMark } from "@/components/site-header";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { reviewContentSubmission } from "@/app/admin/actions";

type SubmissionKind = "event" | "startup" | "group";
type SubmissionRecord = { id: string; title?: string; name?: string; description: string | null; created_at: string; publication_status: "pending_review"; owner_id?: string; created_by?: string };
type ReviewItem = { id: string; kind: SubmissionKind; title: string; description: string | null; createdAt: string; status: string };

export const metadata = { title: "Steward workspace" };

function toReviewItem(kind: SubmissionKind, item: SubmissionRecord): ReviewItem {
  return { id: item.id, kind, title: item.title ?? item.name ?? "Untitled submission", description: item.description, createdAt: item.created_at, status: item.publication_status };
}

function SubmissionLabel({ kind }: { kind: SubmissionKind }) {
  const Icon = kind === "event" ? CalendarDays : kind === "startup" ? CircleCheck : UsersRound;
  return <span className="moderation-kind"><Icon size={15} /> {kind}</span>;
}

async function getStewardQueue(): Promise<{ items: ReviewItem[]; grantCount: number } | null> {
  if (!hasSupabaseEnv()) return null;
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) return null;
    const now = new Date().toISOString();
    const [grantsResult, eventsResult, startupsResult, groupsResult] = await Promise.all([
      supabase.from("admin_grants").select("id").eq("active", true).lte("active_from", now).or(`expires_at.is.null,expires_at.gt.${now}`),
      supabase.from("events").select("id, owner_id, title, description, created_at, publication_status").eq("publication_status", "pending_review").order("created_at", { ascending: true }),
      supabase.from("organizations").select("id, created_by, name, description, created_at, publication_status").eq("publication_status", "pending_review").order("created_at", { ascending: true }),
      supabase.from("community_groups").select("id, owner_id, name, description, created_at, publication_status").eq("publication_status", "pending_review").order("created_at", { ascending: true }),
    ]);
    if (grantsResult.error || eventsResult.error || startupsResult.error || groupsResult.error || !grantsResult.data?.length) return null;
    const userId = authData.user.id;
    const items = [
      ...(eventsResult.data as SubmissionRecord[]).filter((item) => item.owner_id !== userId).map((item) => toReviewItem("event", item)),
      ...(startupsResult.data as SubmissionRecord[]).filter((item) => item.created_by !== userId).map((item) => toReviewItem("startup", item)),
      ...(groupsResult.data as SubmissionRecord[]).filter((item) => item.owner_id !== userId).map((item) => toReviewItem("group", item)),
    ].sort((left, right) => new Date(left.createdAt).valueOf() - new Date(right.createdAt).valueOf());
    return { items, grantCount: grantsResult.data.length };
  } catch {
    return null;
  }
}

export default async function StewardPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string }> }) {
  const [{ error, message }, queue] = await Promise.all([searchParams, getStewardQueue()]);
  if (!queue) return <main className="dashboard-page"><div className="container dashboard-header"><BrandMark light={false} /><Link href="/dashboard" className="text-link">Your dashboard <ArrowRight size={16} /></Link></div><div className="container dashboard-main"><span className="eyebrow">Protected workspace</span><h1 className="display">A local role<br />makes a local room.</h1><p style={{ maxWidth: 590, color: "var(--muted)", lineHeight: 1.6, marginTop: 26 }}>This workspace is available to active local or regional stewards only. If you know your place and want to care for it, submit an application for a scoped role.</p><Link className="button button-dark" style={{ marginTop: 28 }} href="/admin/apply">Apply to lead a chapter</Link></div></main>;
  return <main className="dashboard-page"><div className="container dashboard-header"><BrandMark light={false} /><div style={{ display: "flex", alignItems: "center", gap: 12 }}><ShieldCheck size={19} color="var(--sage)" /><span className="microtype">Scoped stewardship</span></div></div><div className="container dashboard-main"><div className="dashboard-intro"><div><span className="eyebrow">Your local review queue</span><h1 className="display">Keep your part<br />of the network useful.</h1></div><p>You hold {queue.grantCount} active geographic {queue.grantCount === 1 ? "grant" : "grants"}. These decisions affect only the places your role covers, and never give you global control.</p></div>{error && <p className="form-error" role="alert">{error}</p>}{message && <p className="form-success" role="status">{message}</p>}<section className="admin-queue" style={{ marginTop: 0 }}><div className="admin-queue-heading"><div><span className="eyebrow">In your area</span><h2 className="display">Submissions waiting<br />for a careful read.</h2></div><p>{queue.items.length ? "Read the purpose and context. Publish work that strengthens the local network; decline what needs another pass." : "Nothing in your active areas is waiting for review right now."}</p></div>{queue.items.length > 0 && <div className="moderation-queue">{queue.items.map((item) => <article className="moderation-item" key={`${item.kind}-${item.id}`}><div className="moderation-item-meta"><SubmissionLabel kind={item.kind} /><span>Awaiting review</span><time>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(item.createdAt))}</time></div><div className="moderation-item-content"><h3>{item.title}</h3><p>{item.description || "No additional description was supplied."}</p></div><form action={reviewContentSubmission} className="moderation-review"><input type="hidden" name="submissionId" value={item.id} /><input type="hidden" name="kind" value={item.kind} /><label className="form-field"><span>Review note <small>(optional)</small></span><textarea name="note" maxLength={1500} placeholder="A clear, respectful decision record." /></label><div><button className="button button-primary" name="decision" value="publish">Publish</button><button className="button admin-reject" name="decision" value="reject">Decline</button></div></form></article>)}</div>}</section></div></main>;
}
