import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return <div className="site-shell section-paper"><div className="page-hero"><div className="container"><SiteHeader /></div><div className="container"><span className="eyebrow">Plain language, by default</span><h1 className="display">Your data is not our decoration.</h1><p>We use it to make the community work—not to turn your life into an advertising profile.</p></div></div><main className="section"><article className="container legal-copy"><h2 className="display">What we keep</h2><p>Your account details, the profile information you choose to share, event registrations, and the operational records necessary to keep the community safe.</p><h2 className="display">Who can see it</h2><p>Public profile and published-event details are visible according to their chosen visibility. Private contact information, application evidence, and moderation records are not part of public discovery.</p><h2 className="display">Your choices</h2><p>You can update your profile, control its visibility, request an export, or ask for deletion. Some operational records may be retained where necessary for safety, fraud prevention, or legal obligations.</p><p>Questions? <Link href="mailto:privacy@kurnool.community" className="text-link">Email the team</Link>.</p></article></main><SiteFooter /><style>{`.legal-copy{max-width:850px}.legal-copy h2{margin:50px 0 14px;font-size:3rem;line-height:.95}.legal-copy p{max-width:680px;color:#4e5c67;font-size:1.05rem;line-height:1.7}`}</style></div>;
}
