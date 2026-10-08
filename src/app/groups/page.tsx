import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, UsersRound } from "lucide-react";
import { MemberStack } from "@/components/member-stack";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getPublicGroups } from "@/lib/content/public-directory";

export const metadata = { title: "Groups" };

export default async function GroupsPage() {
  const groups = await getPublicGroups();
  return <div className="site-shell page-paper">
    <a className="skip-link" href="#groups">Skip to groups</a>
    <header className="page-top page-top-sage"><div className="container"><SiteHeader actionLabel="Create a group" /></div><div className="container page-title-layout"><span className="eyebrow">A smaller room, more often</span><h1 className="display">Groups with<br />a <em>shared practice.</em></h1><p>For people who want more rhythm than an occasional event: return to the work, the questions, and each other.</p></div></header>
    <main id="groups" className="section"><div className="container directory-header"><div><span className="eyebrow">Member-led spaces</span><h2 className="display">Find the people<br />you return to.</h2></div><p>Some groups are open, others stay small on purpose. Each one names its boundary so the people inside can focus on the reason they gathered.</p></div><div className="container group-directory-grid">{groups.map((group) => <article className="group-directory-card" key={group.slug}><Link href={`/groups/${group.slug}`} className="group-directory-image" aria-label={`View ${group.name}`}><Image src={group.cover} alt="" fill sizes="(max-width: 800px) 100vw, 50vw" /><span>{group.policy}</span><ArrowUpRight size={20} /></Link><div><h2 className="display"><Link href={`/groups/${group.slug}`}>{group.name}</Link></h2><p>{group.summary}</p><div className="group-card-bottom"><MemberStack people={group.members} /><Link href={`/groups/${group.slug}`} className="quiet-link">View group <ArrowUpRight size={15} /></Link></div></div></article>)}</div><div className="container create-directory-strip"><UsersRound size={20} /><p>Have a useful reason for people to keep gathering?</p><Link className="text-link" href="/dashboard/groups/new">Create a group <ArrowUpRight size={16} /></Link></div></main>
    <SiteFooter />
  </div>;
}
