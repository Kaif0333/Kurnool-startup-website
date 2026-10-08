import Link from "next/link";
import { ArrowUpRight, CalendarPlus } from "lucide-react";
import { EventsBrowser } from "@/components/events-browser";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getPublicEvents } from "@/lib/content/public-events";

export const metadata = { title: "Events" };

export default async function EventsPage() {
  const events = await getPublicEvents();
  return <div className="site-shell page-paper">
    <a className="skip-link" href="#events">Skip to events</a>
    <header className="page-top"><div className="container"><SiteHeader actionLabel="Host an event" /></div><div className="container page-title-layout"><span className="eyebrow">Meet · make · move</span><h1 className="display">Rooms with<br /><em>real</em> follow-through.</h1><p>Events for the part of building that is better in person: useful context, honest questions, and people worth staying late to meet.</p></div></header>
    <main id="events" className="section events-page-main"><div className="container"><EventsBrowser events={events} /></div></main>
    <section className="host-strip"><div className="container host-strip-inner"><CalendarPlus size={27} /><div><span className="eyebrow">Bring a good reason</span><h2 className="display">Host the room you wish already existed.</h2></div><Link className="button button-dark" href="/dashboard/events/new">Host an event <ArrowUpRight size={18} /></Link></div></section>
    <SiteFooter />
  </div>;
}
