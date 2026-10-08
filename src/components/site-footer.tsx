import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BrandMark } from "./site-header";

export function SiteFooter() {
  return (
    <footer className="ink-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <BrandMark />
            <p>Local roots. Global ambition. A member-led network for the people building what comes next.</p>
          </div>
          <nav className="footer-nav" aria-label="Platform">
            <span className="microtype">Platform</span>
            <Link href="/events">Events</Link>
            <Link href="/startups">Startups</Link>
            <Link href="/groups">Groups</Link>
            <Link href="/community">Community</Link>
            <Link href="/discover">People</Link>
            <Link href="/steward">Steward workspace</Link>
            <Link href="/admin/apply">Lead a local chapter</Link>
          </nav>
          <nav className="footer-nav" aria-label="Company">
            <span className="microtype">Community</span>
            <Link href="/stories">Stories</Link>
            <Link href="/about">About</Link>
            <Link href="/privacy">Privacy</Link>
            <a href="mailto:hello@kurnool.community">Say hello <ArrowUpRight size={13} /></a>
          </nav>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Kurnool Startup Community</span>
          <span>Built slowly, with intent.</span>
        </div>
      </div>
    </footer>
  );
}
