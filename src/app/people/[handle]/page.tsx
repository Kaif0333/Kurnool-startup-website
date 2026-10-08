import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, MapPin, Sparkles } from "lucide-react";
import { notFound } from "next/navigation";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getPublicGroups, getPublicPerson, getPublicStartups } from "@/lib/content/public-directory";

type PersonPageProps = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: PersonPageProps) {
  const { handle } = await params;
  return { title: (await getPublicPerson(handle))?.name ?? "Community member" };
}

export default async function PersonPage({ params }: PersonPageProps) {
  const { handle } = await params;
  const [person, startups, groups] = await Promise.all([getPublicPerson(handle), getPublicStartups(), getPublicGroups()]);
  if (!person) notFound();
  const affiliatedStartups = startups.filter((startup) => startup.team.some((member) => member.handle === person.handle));
  const affiliatedGroups = groups.filter((group) => group.members.some((member) => member.handle === person.handle));

  return <div className="site-shell detail-page person-detail-page">
    <div className="detail-header"><div className="container"><SiteHeader actionLabel="Create a profile" /></div></div>
    <main>
      <div className="container detail-back"><Link href="/discover" className="text-link"><ArrowLeft size={16} /> All people</Link></div>
      <section className="container person-detail-hero">
        <div className="person-detail-photo"><Image src={person.avatar} alt={`Portrait of ${person.name}`} fill sizes="(max-width: 800px) 100vw, 35vw" /></div>
        <div><span className="eyebrow">Member profile</span><h1 className="display">{person.name}</h1><p className="person-role">{person.role}</p><p className="person-bio">{person.bio}</p><p className="person-location"><MapPin size={16} /> Kurnool, Andhra Pradesh</p><Link href="/sign-in" className="button button-dark">Request an introduction <ArrowUpRight size={17} /></Link></div>
      </section>
      <section className="container affiliation-section">
        <div><span className="eyebrow">Community context</span><h2 className="display">Where you’ll find them.</h2></div>
        <div className="affiliation-list">
          <div><Sparkles size={18} /><span>Startups</span><p>{affiliatedStartups.length ? affiliatedStartups.map((startup) => startup.name).join(" · ") : "Building independently"}</p></div>
          <div><Sparkles size={18} /><span>Groups</span><p>{affiliatedGroups.length ? affiliatedGroups.map((group) => group.name).join(" · ") : "Open to useful rooms"}</p></div>
        </div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
