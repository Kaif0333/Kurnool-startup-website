import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { MemberStack } from "@/components/member-stack";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getPublicStartups } from "@/lib/content/public-directory";

export const metadata = { title: "Startups" };

export default async function StartupsPage() {
  const startups = await getPublicStartups();
  return <div className="site-shell page-paper">
    <a className="skip-link" href="#startups">Skip to startups</a>
    <header className="page-top page-top-sand"><div className="container"><SiteHeader actionLabel="Add your startup" /></div><div className="container page-title-layout"><span className="eyebrow">Kurnool, in motion</span><h1 className="display">Work with<br />a <em>point of view.</em></h1><p>Early teams turning local clarity into useful products, practical services, and new ways of working.</p></div></header>
    <main id="startups" className="section"><div className="container directory-header"><div><span className="eyebrow">The startup directory</span><h2 className="display">Small teams.<br />Serious work.</h2></div><p>Profiles are designed for a real first introduction: the people, the context, and the question they are still working on.</p></div><div className="container startup-grid">{startups.map((startup) => <article className="startup-card" key={startup.slug}><Link href={`/startups/${startup.slug}`} className="startup-card-image" aria-label={`View ${startup.name}`}><Image src={startup.cover} alt="" fill sizes="(max-width: 800px) 100vw, 50vw" /><span>{startup.stage}</span><ArrowUpRight size={20} /></Link><div><div className="card-kicker"><span>{startup.category}</span><span>Kurnool</span></div><h2 className="display"><Link href={`/startups/${startup.slug}`}>{startup.name}</Link></h2><p>{startup.pitch}</p><div className="startup-card-bottom"><MemberStack people={startup.team} label="team" limit={3} /><Link href={`/startups/${startup.slug}`} className="quiet-link">Profile <ArrowUpRight size={15} /></Link></div></div></article>)}</div><div className="container create-directory-strip"><Plus size={20} /><p>Building something with a point of view?</p><Link className="text-link" href="/dashboard/startups/new">Add your startup <ArrowUpRight size={16} /></Link></div></main>
    <SiteFooter />
  </div>;
}
