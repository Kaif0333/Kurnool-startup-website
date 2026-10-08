import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { applyForAdmin } from "./actions";
import { BrandMark } from "@/components/site-header";

export const metadata = { title: "Lead a local chapter" };

export default async function ApplyForAdmin({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return <main className="auth-page"><div className="auth-layout"><aside className="auth-aside"><BrandMark /><p className="auth-quote">Local communities get better when someone takes responsibility for the room.</p><span className="microtype">Trust is granted slowly, and used carefully.</span></aside><section className="auth-main"><form action={applyForAdmin} className="auth-form"><Link href="/" className="text-link" style={{marginBottom:25}}><ArrowLeft size={16}/> Back home</Link><span className="eyebrow" style={{color:"var(--terracotta-deep)"}}>Lead a local chapter</span><h1 className="display">Be a good steward.</h1><p>Local admins can support events, startup profiles, groups, and community moderation within a clearly defined geographic area. Every application is reviewed by a super-admin.</p>{error && <p className="form-error" role="alert">{error}</p>}<label className="form-field"><span>City, district, or area</span><input name="geoSlug" required placeholder="e.g. kurnool" /></label><label className="form-field"><span>Why are you the right person for this?</span><textarea name="reason" required minLength={60} placeholder="Tell us about your local context, the people you serve, and how you will keep the space useful." /></label><button className="button button-primary" style={{marginTop:10}}>Submit application</button><p style={{ marginTop: 22, fontSize: ".78rem" }}>Already approved? <Link className="text-link" href="/steward">Open your steward workspace</Link>.</p></form></section></div></main>;
}
