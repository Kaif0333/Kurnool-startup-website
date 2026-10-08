import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

const stories = [
  ["THE LOCAL ADVANTAGE", "The room after the room: why founder communities endure", "The useful part of an event is often the conversation nobody planned."],
  ["BUILDING FROM HERE", "What becomes possible when talent stays close to home", "A conversation with people choosing to build careers and companies in Kurnool."],
  ["FIELD NOTES", "A founder’s guide to asking better questions", "Less performance, more signal: a simple discipline for early-stage conversations."],
];

export const metadata = { title: "Stories" };

export default function StoriesPage() {
  return <div className="site-shell section-paper"><div className="page-hero"><div className="container"><SiteHeader /></div><div className="container"><span className="eyebrow">Notes from the network</span><h1 className="display">The things we’re figuring out.</h1><p>Good questions, honest reflections, and field notes from people in the work.</p></div></div><main className="section"><div className="container"><div className="program-list">{stories.map(([tag,title,description], index)=><article className="story-row" key={title}><span className="story-index">0{index+1}</span><div><span className="eyebrow" style={{ color: "#dd5c44" }}>{tag}</span><h2 className="display">{title}</h2><p>{description}</p><Link href="/sign-in" className="text-link">Read the note <ArrowRight size={16} /></Link></div></article>)}</div></div></main><SiteFooter /><style>{`.story-row{display:grid;grid-template-columns:120px minmax(0,1fr);gap:30px;padding:48px 0;border-top:1px solid rgba(7,22,36,.15)}.story-index{font-family:Georgia,serif;font-size:2rem;color:#da5139}.story-row h2{max-width:760px;margin:10px 0 15px;font-size:clamp(2.4rem,4vw,4.8rem);line-height:.95}.story-row p{max-width:600px;margin:0 0 22px;color:#59666e;line-height:1.6}@media(max-width:560px){.story-row{grid-template-columns:1fr;gap:14px;padding:36px 0}}`}</style></div>;
}
