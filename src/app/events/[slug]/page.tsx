import Link from "next/link";
import { ArrowLeft, ArrowUpRight, CalendarDays, Clock3, MapPin, UsersRound } from "lucide-react";
import { notFound } from "next/navigation";
import { MemberStack } from "@/components/member-stack";
import { PhotoMosaic } from "@/components/photo-mosaic";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getPublicEvent } from "@/lib/content/public-events";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { reserveEventSeat } from "./actions";

type EventDetailPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string; message?: string }>;
};

type RsvpStatus = "registered" | "waitlisted" | "checked_in" | "cancelled" | null;

async function getRsvpState(eventId?: string): Promise<{ signedIn: boolean; onboardingComplete: boolean; status: RsvpStatus }> {
  if (!eventId || !hasSupabaseEnv()) return { signedIn: false, onboardingComplete: false, status: null };
  try {
    const supabase = await createClient();
    const { data: authData } = await supabase.auth.getUser();
    if (!authData.user) return { signedIn: false, onboardingComplete: false, status: null };
    const [{ data: profile }, { data: registration }] = await Promise.all([
      supabase.from("profiles").select("onboarding_completed_at").eq("id", authData.user.id).maybeSingle(),
      supabase.from("event_registrations").select("status").eq("event_id", eventId).eq("user_id", authData.user.id).maybeSingle(),
    ]);
    return { signedIn: true, onboardingComplete: Boolean(profile?.onboarding_completed_at), status: (registration?.status as RsvpStatus | undefined) ?? null };
  } catch {
    return { signedIn: false, onboardingComplete: false, status: null };
  }
}

export async function generateMetadata({ params }: EventDetailPageProps) {
  const { slug } = await params;
  const event = await getPublicEvent(slug);
  return { title: event?.title ?? "Event" };
}

export default async function EventDetailPage({ params, searchParams }: EventDetailPageProps) {
  const [{ slug }, { error, message }] = await Promise.all([params, searchParams]);
  const event = await getPublicEvent(slug);
  if (!event) notFound();
  const rsvp = await getRsvpState(event.id);
  const eventPath = `/events/${event.slug}`;
  const rsvpControl = !rsvp.signedIn || !event.id
    ? <Link href={`/sign-in?next=${encodeURIComponent(eventPath)}`} className="button button-primary">Create a profile to RSVP <ArrowUpRight size={17} /></Link>
    : !rsvp.onboardingComplete
      ? <Link href={`/onboarding?next=${encodeURIComponent(eventPath)}`} className="button button-primary">Complete your profile to RSVP <ArrowUpRight size={17} /></Link>
    : rsvp.status === "registered" || rsvp.status === "checked_in"
      ? <span className="button button-dark" aria-live="polite">Your seat is reserved</span>
      : rsvp.status === "waitlisted"
        ? <span className="button button-dark" aria-live="polite">You’re on the waitlist</span>
        : <form action={reserveEventSeat}><input type="hidden" name="eventId" value={event.id} /><input type="hidden" name="slug" value={event.slug} /><button className="button button-primary">Reserve your seat <ArrowUpRight size={17} /></button></form>;

  return <div className="site-shell detail-page">
    <a className="skip-link" href="#event-content">Skip to event details</a>
    <div className="detail-header"><div className="container"><SiteHeader actionLabel="Create a profile" /></div></div>
    <main id="event-content">
      <div className="container detail-back"><Link href="/events" className="text-link"><ArrowLeft size={16} /> All events</Link></div>
      <section className="container event-detail-hero">
        <div><div className="detail-label-row"><span className="eyebrow">{event.tags.join(" · ")}</span><span>{event.dateLabel}</span></div><h1 className="display">{event.title}</h1><p>{event.summary}</p></div>
        <aside className="event-rsvp-card">
          <div className="rsvp-date"><b>{event.day}</b><span>{event.month}<small>{event.year}</small></span></div>
          <div className="rsvp-facts"><span><Clock3 size={17} /> {event.time}</span><span><MapPin size={17} /> {event.venue}<small>{event.location}</small></span><span><UsersRound size={17} /> {event.capacity > 0 ? event.registered === null ? `${event.capacity}-seat room` : `${event.capacity - event.registered} seats left` : "Open room"}<small>{event.registered === null ? "Capacity is held for people who show up." : `${event.registered} people already coming`}</small></span></div>
          {error && <p className="form-error" role="alert">{error}</p>}{message && <p className="form-success" role="status">{message}</p>}
          {rsvpControl}
          <small className="rsvp-note"><CalendarDays size={14} /> A small room, held for people who show up.</small>
        </aside>
      </section>
      <div className="container"><PhotoMosaic images={event.gallery} title={event.title} /></div>
      <section className="container detail-reading-grid"><article><span className="eyebrow">Why this room</span><p className="detail-reading-lede">{event.description}</p><div className="detail-reading-rule" /><div className="detail-copy"><div><span className="microtype">The pace</span><p>There is no stage and no pitch-deck parade. We leave enough space for a good introduction to become a more useful conversation.</p></div><div><span className="microtype">Good to know</span><p>Come as you are. The host will send the practical details after your RSVP, with enough time to plan the evening.</p></div></div></article><aside className="detail-host-card"><span className="eyebrow">Hosted by</span><h2 className="display">People who make room for the work.</h2><MemberStack people={event.hosts} label="hosts" limit={4} /><div className="host-profile-list">{event.hosts.map((person) => <Link href={`/people/${person.handle}`} key={person.handle}><span>{person.name}</span><small>{person.role}</small><ArrowUpRight size={15} /></Link>)}</div></aside></section>
    </main>
    <SiteFooter />
  </div>;
}
