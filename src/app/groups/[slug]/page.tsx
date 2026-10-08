import Link from "next/link";
import { ArrowLeft, ArrowUpRight, LockKeyhole, UsersRound } from "lucide-react";
import { notFound } from "next/navigation";
import { MemberStack } from "@/components/member-stack";
import { PhotoMosaic } from "@/components/photo-mosaic";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getPublicGroup } from "@/lib/content/public-directory";

type GroupDetailPageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: GroupDetailPageProps) {
  const { slug } = await params;
  return { title: (await getPublicGroup(slug))?.name ?? "Group" };
}

export default async function GroupDetailPage({ params }: GroupDetailPageProps) {
  const { slug } = await params;
  const group = await getPublicGroup(slug);
  if (!group) notFound();
  return <div className="site-shell detail-page group-detail-page"><div className="detail-header"><div className="container"><SiteHeader actionLabel="Create a profile" /></div></div><main><div className="container detail-back"><Link href="/groups" className="text-link"><ArrowLeft size={16} /> All groups</Link></div><section className="container startup-detail-hero group-detail-hero"><div><div className="detail-label-row"><span className="eyebrow">Kurnool community group</span><span>{group.policy}</span></div><h1 className="display">{group.name}</h1><p>{group.summary}</p></div><aside className="startup-fact-card"><LockKeyhole size={21} /><span className="eyebrow">Membership</span><p>{group.policy}</p><div><UsersRound size={16} /> {group.members.length} founding members</div><Link href="/sign-in" className="button button-dark">Join this group <ArrowUpRight size={17} /></Link></aside></section><div className="container"><PhotoMosaic images={group.gallery} title={group.name} /></div><section className="container detail-reading-grid"><article><span className="eyebrow">The reason to return</span><p className="detail-reading-lede">{group.description}</p><div className="detail-reading-rule" /><div className="detail-copy"><div><span className="microtype">What it makes space for</span><p>Work in progress, honest questions, and introductions with more context than a profile can carry alone.</p></div><div><span className="microtype">Affiliated work</span><p>{group.affiliatedStartups.join(" and ")} are part of the wider constellation around this room.</p></div></div></article><aside className="detail-host-card"><span className="eyebrow">Organized by</span><h2 className="display">People who keep the room useful.</h2><MemberStack people={group.organizers} label="organizers" limit={4} /><div className="host-profile-list">{group.organizers.map((person) => <Link href={`/people/${person.handle}`} key={person.handle}><span>{person.name}</span><small>{person.role}</small><ArrowUpRight size={15} /></Link>)}</div></aside></section></main><SiteFooter /></div>;
}
