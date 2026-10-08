"use client";

import Link from "next/link";
import Image from "next/image";
import { Menu, X } from "lucide-react";
import { useState } from "react";

const links = [
  { href: "/discover", label: "Discover" },
  { href: "/events", label: "Events" },
  { href: "/startups", label: "Startups" },
  { href: "/groups", label: "Groups" },
  { href: "/community", label: "Community" },
  { href: "/stories", label: "Stories" },
];

export function BrandMark({ light = true }: { light?: boolean }) {
  return (
    <Link href="/" className={`brand-logo ${light ? "brand-logo-light" : "brand-logo-dark"}`} aria-label="Kurnool Startup Community home">
      <Image src="/brand/kurnool-startup-logo.png" alt="" fill sizes="180px" priority />
      <span className="sr-only">Kurnool Startup Community</span>
    </Link>
  );
}

export function SiteHeader({ actionLabel = "Join the community" }: { actionLabel?: string }) {
  const [open, setOpen] = useState(false);

  return (
    <header className="topbar">
      <div className="container topbar-inner">
        <BrandMark />
        <nav className="nav" aria-label="Primary navigation">
          {links.map((link) => (
            <Link key={link.href} href={link.href}>{link.label}</Link>
          ))}
        </nav>
        <Link className="button button-primary topbar-action" href="/sign-in">{actionLabel}</Link>
        <button
          className="mobile-nav-toggle"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      {open && (
        <nav className="mobile-menu container" aria-label="Mobile navigation">
          {links.map((link) => (
            <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>{link.label}</Link>
          ))}
          <Link className="button button-primary" href="/sign-in" onClick={() => setOpen(false)}>{actionLabel}</Link>
        </nav>
      )}
    </header>
  );
}
