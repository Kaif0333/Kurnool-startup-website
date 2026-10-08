import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function Hero() {
  return <section className="hero" aria-labelledby="hero-title">
    <div className="container hero-layout">
      <div className="hero-copy">
        <span className="eyebrow hero-kicker">Kurnool’s independent startup network</span>
        <h1 id="hero-title" className="display">Build close.<br /><em>Think</em> without edges.</h1>
        <p>For people starting companies, backing conviction, and making meaningful work in Kurnool — with a door open to the world.</p>
        <div className="hero-actions">
          <Link className="button button-primary" href="/events">Find your next room <ArrowUpRight size={18} /></Link>
          <Link className="button button-quiet" href="/sign-in">Create a profile</Link>
        </div>
        <div className="hero-proof" aria-label="Community members include founders, investors, operators and builders"><span>Founders</span><i /><span>Investors</span><i /><span>Operators</span><i /><span>Builders</span></div>
      </div>
      <div className="hero-art" aria-label="Members gathering at a community event">
        <div className="hero-art-frame"><Image src="/media/demo/event-circle.jpg" alt="People in conversation at a community gathering" fill priority sizes="(max-width: 900px) 100vw, 45vw" /></div>
        <div className="hero-note hero-note-top"><span className="eyebrow">Next room</span><b>Founder Circle</b><small>18 Sep · Kurnool</small></div>
        <div className="hero-note hero-note-bottom"><span>One useful conversation can change the shape of a week.</span><ArrowUpRight size={19} /></div>
        <span className="hero-orbit hero-orbit-one" />
        <span className="hero-orbit hero-orbit-two" />
      </div>
    </div>
  </section>;
}
