import Link from "next/link";
import { ArrowLeft, ArrowUpRight, BriefcaseBusiness, MapPin } from "lucide-react";
import { notFound } from "next/navigation";
import { MemberStack } from "@/components/member-stack";
import { PhotoMosaic } from "@/components/photo-mosaic";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getPublicStartup } from "@/lib/content/public-directory";

type StartupDetailPageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: StartupDetailPageProps) {
  const { slug } = await params;
  return { title: (await getPublicStartup(slug))?.name ?? "Startup" };
}

export default async function StartupDetailPage({ params }: StartupDetailPageProps) {
  const { slug } = await params;
  const startup = await getPublicStartup(slug);
  if (!startup) notFound();
  return <div className="site-shell detail-page startup-detail-page">
    <div className="detail-header"><div className="container"><SiteHeader actionLabel="Create a profile" /></div></div>
    <main><div className="container detail-back"><Link href="/startups" className="text-link"><ArrowLeft size={16} /> All startups</Link></div><section className="container startup-detail-hero"><div><div className="detail-label-row"><span className="eyebrow">{startup.category}</span><span>{startup.stage} · Kurnool, India</span></div><h1 className="display">{startup.name}</h1><p>{startup.pitch}</p></div><aside className="startup-fact-card"><BriefcaseBusiness size={21} /><span className="eyebrow">The brief</span><p>Independent startup profile</p><div><MapPin size={16} /> Kurnool, Andhra Pradesh</div><Link href="/sign-in" className="button button-dark">Request an introduction <ArrowUpRight size={17} /></Link></aside></section><div className="container"><PhotoMosaic images={startup.gallery} title={startup.name} /></div><section className="container detail-reading-grid"><article><span className="eyebrow">What they are building</span><p className="detail-reading-lede">{startup.description}</p><div className="detail-reading-rule" /><div className="detail-copy"><div><span className="microtype">The current focus</span><p>Talk to the team about the local insight behind the work, what they are testing, and the collaborators they hope to meet.</p></div><div><span className="microtype">Part of the network</span><p>{startup.groups.join(" and ")} give this team a recurring place to compare notes, make introductions, and keep moving.</p></div></div></article><aside className="detail-host-card"><span className="eyebrow">The people behind it</span><h2 className="display">A company is also the people who keep showing up.</h2><MemberStack people={startup.team} label="team members" limit={4} /><div className="host-profile-list">{startup.team.map((person) => <Link href={`/people/${person.handle}`} key={person.handle}><span>{person.name}</span><small>{person.role}</small><ArrowUpRight size={15} /></Link>)}</div></aside></section></main>
    <SiteFooter />
  </div>;
}
