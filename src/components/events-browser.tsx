"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, MapPin, UsersRound } from "lucide-react";
import { useMemo, useState } from "react";
import { demoEvents, type PublicEvent } from "@/lib/content/demo";
import { MemberStack } from "./member-stack";

const filters = ["All", "Founders", "Founder support", "Community"] as const;

export function EventsBrowser({ compact = false, events: sourceEvents = demoEvents }: { compact?: boolean; events?: readonly PublicEvent[] }) {
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const events = useMemo(
    () => filter === "All" ? sourceEvents : sourceEvents.filter((event) => event.tags.includes(filter)),
    [filter, sourceEvents],
  );

  return <section className={`event-archive ${compact ? "event-archive-compact" : ""}`} aria-label="Event archive">
    {!compact && <div className="archive-bar">
      <div>
        <span className="eyebrow">The next few rooms</span>
        <p>Good people, a clear purpose, and enough time to stay with the useful part.</p>
      </div>
      <div className="archive-filters" aria-label="Filter events">
        {filters.map((item) => <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}</button>)}
      </div>
    </div>}
    <div className="event-card-grid">
      {events.map((event, index) => <article className={`event-photo-card ${index === 0 && !compact ? "event-photo-card-featured" : ""}`} key={event.slug}>
        <Link href={`/events/${event.slug}`} className="event-card-image" aria-label={`View ${event.title}`}>
          <Image src={event.cover} alt="" fill sizes="(max-width: 700px) 100vw, (max-width: 1050px) 50vw, 33vw" />
          <span className="event-date-stamp"><b>{event.day}</b><small>{event.month}</small></span>
          <span className="event-card-arrow"><ArrowUpRight size={20} /></span>
        </Link>
        <div className="event-card-copy">
          <div className="event-card-kicker"><span>{event.tags[0]}</span><span>{event.time.split(" – ")[0]}</span></div>
          <h2 className="display"><Link href={`/events/${event.slug}`}>{event.title}</Link></h2>
          <p>{event.summary}</p>
          <div className="event-card-meta">
            <span><MapPin size={15} /> {event.venue}</span>
            <span><UsersRound size={15} /> {event.capacity > 0 ? event.registered === null ? `${event.capacity}-seat room` : `${event.capacity - event.registered} seats left` : "Open room"}</span>
          </div>
          <div className="event-card-bottom"><MemberStack people={event.hosts} label="hosts" limit={2} /><Link className="quiet-link" href={`/events/${event.slug}`}>Details <ArrowUpRight size={15} /></Link></div>
        </div>
      </article>)}
    </div>
    {events.length === 0 && <div className="archive-empty"><CalendarDays size={22} /><p>No upcoming rooms match that theme yet.</p></div>}
  </section>;
}
