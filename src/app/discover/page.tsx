import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getPublicPeople } from "@/lib/content/public-directory";

export const metadata = { title: "Discover people" };

export default async function DiscoverPage() {
  const people = await getPublicPeople();
  return <div className="site-shell page-paper">
    <a className="skip-link" href="#people">Skip to people</a>
    <header className="page-top page-top-rose"><div className="container"><SiteHeader /></div><div className="container page-title-layout"><span className="eyebrow">The directory is a door, not a database</span><h1 className="display">People worth<br /><em>knowing.</em></h1><p>Founders, investors, operators, and generous specialists — enough signal to make the first conversation easier.</p></div></header>
    <main id="people" className="section"><div className="container directory-header"><div><span className="eyebrow">Kurnool and beyond</span><h2 className="display">Start close.<br />Think wider.</h2></div><p>No vanity metrics. Just the work people care about, a way to understand their context, and permission to make a thoughtful introduction.</p></div><div className="container people-directory-grid">{people.map((person) => <article className="person-profile-card" key={person.handle}><Link href={`/people/${person.handle}`} className="person-profile-image" aria-label={`View ${person.name}'s profile`}><Image src={person.avatar} alt="" fill sizes="(max-width: 700px) 50vw, 25vw" /><ArrowUpRight size={18} /></Link><div><h2 className="display"><Link href={`/people/${person.handle}`}>{person.name}</Link></h2><span>{person.role}</span><p>{person.bio}</p><div className="person-card-location"><MapPin size={14} /> Kurnool, India</div></div></article>)}</div></main>
    <SiteFooter />
  </div>;
}
