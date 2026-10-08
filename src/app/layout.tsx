import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://kurnool.community"),
  title: {
    default: "Kurnool Startup Community",
    template: "%s · Kurnool Startup Community",
  },
  description:
    "A living network for founders, startups, investors, builders, and the people shaping what comes next.",
  keywords: ["Kurnool", "startup", "founders", "events", "investors", "Andhra Pradesh"],
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "Kurnool Startup Community",
    title: "Kurnool Startup Community",
    description: "Where builders find their people.",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
