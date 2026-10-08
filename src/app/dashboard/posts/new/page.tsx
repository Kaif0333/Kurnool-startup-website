import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandMark } from "@/components/site-header";
import { submitPost } from "./actions";

export const metadata = { title: "Share an update" };

export default async function NewPostPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <main className="auth-page"><div className="auth-layout"><aside className="auth-aside"><BrandMark /><p className="auth-quote">The useful update is the one that gives someone a way in.</p><span className="microtype">Specific beats polished. Context beats noise.</span></aside><section className="auth-main"><form action={submitPost} className="auth-form" style={{ maxWidth: 620 }}><Link href="/dashboard" className="text-link" style={{ marginBottom: 25 }}><ArrowLeft size={16} /> Back to your dashboard</Link><span className="eyebrow" style={{ color: "#59666e" }}>Community update</span><h1 className="display">Start a useful thread.</h1><p>Ask for help, share something learned, post an opportunity, or let people know about a gathering.</p>{error && <p className="form-error" role="alert">{error}</p>}<label className="form-field"><span>What kind of update?</span><select name="type" defaultValue="update"><option value="update">Progress update</option><option value="ask">Ask the community</option><option value="opportunity">Opportunity</option><option value="event_note">Event note</option></select></label><label className="form-field"><span>Title</span><input name="title" required minLength={4} maxLength={180} placeholder="Make the invitation clear." /></label><label className="form-field"><span>The useful context</span><textarea name="body" required minLength={20} maxLength={5000} placeholder="What is happening, who is it for, and how can the right person help?" /></label><button className="button button-primary" style={{ marginTop: 8 }}>Share with the community</button></form></section></div></main>;
}
