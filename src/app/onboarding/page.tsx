import Link from "next/link";
import { CalendarDays, Home, Lightbulb, UsersRound } from "lucide-react";
import { OnboardingFlow } from "@/components/onboarding-flow";
import { BrandMark } from "@/components/site-header";

export const metadata = { title: "Welcome" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next: requestedNext } = await searchParams;
  const next = requestedNext?.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/dashboard";
  return <div className="onboarding-page"><div className="onboarding-frame"><aside className="app-sidebar"><BrandMark /><nav className="app-nav"><Link href="/"><Home size={21} /> Home</Link><Link href="/discover"><UsersRound size={21} /> People</Link><Link href="/startups"><Lightbulb size={21} /> Startups</Link><Link href="/events"><CalendarDays size={21} /> Events</Link></nav><div className="sidebar-stamp microtype">Ideas<br />People<br />A stronger Kurnool</div></aside><OnboardingFlow error={error} next={next} /></div></div>;
}
