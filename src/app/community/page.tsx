import Link from "next/link";
import { ArrowRight, MessageCircle, Sparkles } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseEnv } from "@/lib/supabase/env";

type Relation<T> = T | T[] | null;
type CommunityPost = { id: string; type: "update" | "ask" | "opportunity" | "event_note"; title: string; body: string; published_at: string; profiles: Relation<{ display_name: string | null; handle: string | null }>; organizations: Relation<{ name: string }> };

export const metadata = { title: "Community" };

async function getPosts(): Promise<CommunityPost[]> {
  if (!hasSupabaseEnv()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("community_posts").select("id, type, title, body, published_at, profiles:author_id(display_name, handle), organizations:organization_id(name)").eq("publication_status", "published").eq("moderation_status", "clear").order("published_at", { ascending: false }).limit(30);
  return error ? [] : (data as CommunityPost[]);
}

const labels = { update: "Progress update", ask: "Ask the community", opportunity: "Opportunity", event_note: "Event note" };

function firstRelation<T>(relation: Relation<T>): T | undefined {
  return Array.isArray(relation) ? relation[0] : relation ?? undefined;
}

export default async function CommunityPage({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  const [{ message }, posts] = await Promise.all([searchParams, getPosts()]);
  return <div className="site-shell section-paper"><div className="page-hero"><div className="container"><SiteHeader actionLabel="Share an update" /></div><div className="container"><span className="eyebrow">The conversations between the big moments</span><h1 className="display">Keep the signal<br />in the room.</h1><p>Practical updates, honest asks, and opportunities that give someone a way to contribute.</p></div></div><main className="section"><div className="container"><div className="community-toolbar"><div><span className="eyebrow" style={{ color: "#52616d" }}>Community board</span><h2 className="display">What people are making move.</h2></div><Link href="/dashboard/posts/new" className="button button-dark">Share an update <ArrowRight size={18} /></Link></div>{message && <p className="form-success" role="status">{message}</p>}{posts.length ? <div className="community-feed">{posts.map((post) => { const author = firstRelation(post.profiles); const organization = firstRelation(post.organizations); return <article className="community-post" key={post.id}><div className="community-post-meta"><span className="microtype">{labels[post.type]}</span><span>{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(post.published_at))}</span></div><div><h3>{post.title}</h3><p>{post.body}</p><div className="community-post-byline"><Sparkles size={15} /> {author?.display_name ?? author?.handle ?? "Community member"}{organization?.name ? ` · ${organization.name}` : ""}</div></div><Link href="/sign-in" className="row-arrow" aria-label={`Join the conversation about ${post.title}`}><MessageCircle size={19} /></Link></article>; })}</div> : <div className="community-empty"><Sparkles size={25} /><h2 className="display">The first useful update starts here.</h2><p>Once Supabase is connected, member updates will appear here under database-enforced moderation and visibility rules.</p><Link href="/dashboard/posts/new" className="text-link">Share the first update <ArrowRight size={16} /></Link></div>}</div></main><SiteFooter /></div>;
}
