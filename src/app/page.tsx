import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Sparkles } from "lucide-react";
import { EventsBrowser } from "@/components/events-browser";
import { Hero } from "@/components/hero";
import { MemberStack } from "@/components/member-stack";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getPublicGroups, getPublicStartups } from "@/lib/content/public-directory";
import { getPublicEvents } from "@/lib/content/public-events";

export default async function HomePage() {
  const [events, startups, groups] = await Promise.all([getPublicEvents(), getPublicStartups(), getPublicGroups()]);
  const featuredStartup = startups[0];
  return <div className="site-shell">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <div className="home-hero"><div className="container"><SiteHeader /></div><Hero /></div>
    <main id="main-content">
      <section className="section section-paper home-events" aria-labelledby="events-title">
        <div className="container section-intro">
          <div><span className="eyebrow">On the calendar</span><h2 id="events-title" className="display">A reason to step<br />away from the screen.</h2></div>
          <div><p>Small rooms, generous hosts, and conversations with enough context to lead somewhere real.</p><Link className="text-link" href="/events">All upcoming events <ArrowRight size={16} /></Link></div>
        </div>
        <div className="container"><EventsBrowser compact events={events} /></div>
      </section>
      <section className="section section-tint" aria-labelledby="network-title">
        <div className="container connection-layout">
          <div className="connection-statement"><span className="eyebrow">A network with a pulse</span><h2 id="network-title" className="display">The local context makes the work stronger.</h2><p>More than a directory: a way to find peers, possible collaborators, and the next useful room.</p></div>
          <div className="connection-list">
            <div><span>01</span><p>Put your work in view without turning it into a performance.</p></div>
            <div><span>02</span><p>Find people who understand the difficult middle — not just the launch.</p></div>
            <div><span>03</span><p>Turn a local conversation into a wider possibility.</p></div>
          </div>
        </div>
      </section>
      <section className="section section-paper" aria-labelledby="work-title">
        <div className="container section-intro section-intro-tight"><div><span className="eyebrow">Work in progress</span><h2 id="work-title" className="display">Teams worth<br />paying attention to.</h2></div><Link href="/startups" className="text-link">Explore startups <ArrowRight size={16} /></Link></div>
        {featuredStartup && <div className="container feature-work-card">
          <div className="feature-work-image"><Image src={featuredStartup.cover} alt={`${featuredStartup.name} team in conversation`} fill sizes="(max-width: 800px) 100vw, 50vw" /></div>
          <div className="feature-work-copy"><span className="eyebrow">{featuredStartup.category} · {featuredStartup.stage}</span><h3 className="display">{featuredStartup.name}</h3><p>{featuredStartup.pitch}</p><MemberStack people={featuredStartup.team} label="team" limit={2} /><Link href={`/startups/${featuredStartup.slug}`} className="button button-dark">See the company <ArrowUpRight size={17} /></Link></div>
        </div>}
      </section>
      <section className="section groups-home" aria-labelledby="groups-title">
        <div className="container section-intro"><div><span className="eyebrow">Find your smaller room</span><h2 id="groups-title" className="display">Groups with<br />a point of view.</h2></div><div><p>For more rhythm than an occasional event: working groups, founder circles, and people returning to a shared practice.</p><Link className="text-link" href="/groups">Browse groups <ArrowRight size={16} /></Link></div></div>
        <div className="container group-teaser-grid">{groups.map((group) => <article className="group-teaser" key={group.slug}><Link href={`/groups/${group.slug}`} className="group-teaser-image" aria-label={`View ${group.name}`}><Image src={group.cover} alt="" fill sizes="(max-width: 700px) 100vw, 50vw" /></Link><div><span className="eyebrow">{group.policy}</span><h3 className="display"><Link href={`/groups/${group.slug}`}>{group.name}</Link></h3><p>{group.summary}</p><MemberStack people={group.members} limit={4} /></div></article>)}</div>
      </section>
      <section className="join-banner"><div className="container join-banner-inner"><Sparkles size={24} /><div><span className="eyebrow">Start with a profile</span><h2 className="display">There is room for your next good idea.</h2></div><Link className="button button-primary" href="/sign-in">Join the community <ArrowUpRight size={18} /></Link></div></section>
    </main>
    <SiteFooter />
  </div>;
}
