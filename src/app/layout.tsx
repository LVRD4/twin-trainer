import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { currentProfile } from "@/lib/supabase/server";
import { hasSupabase } from "@/lib/supabase/config";
import "./globals.css";

const sans = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-sans" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Twin Trainer",
  description: "Learn to troubleshoot real machines on their digital twin.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await currentProfile();
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <header className="top">
          <Link href="/" className="brand">Twin Trainer<small>Arden AW-4 sheetfed press · prototype</small></Link>
          <nav aria-label="Main">
            <Link href="/train">Train</Link>
            <Link href="/dashboard">Dashboard</Link>
            <Link href="/scenarios">Scenario format</Link>
            {hasSupabase && (user
              ? <form action="/auth/signout" method="post"><button className="link">Sign out{profile?.display_name ? ` (${profile.display_name})` : ""}</button></form>
              : <Link href="/login">Sign in</Link>)}
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
