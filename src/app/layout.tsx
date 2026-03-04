import type { Metadata } from "next";
import { Rajdhani, JetBrains_Mono, Orbitron } from "next/font/google";
import Link from "next/link";
import TacticalBackground from "@/components/ui/TacticalBackground";
import "./globals.css";

const rajdhani = Rajdhani({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-rajdhani",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const orbitron = Orbitron({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-orbitron",
  display: "swap",
});

export const metadata: Metadata = {
  title: "LiveStrikeMap - Real-Time OSINT Conflict Monitor",
  description:
    "Real-time OSINT conflict monitoring dashboard with tactical map visualization for Middle East events. Track strikes, military activity, and geopolitical developments.",
  keywords: [
    "OSINT",
    "conflict monitor",
    "strike map",
    "real-time",
    "Middle East",
    "tactical",
  ],
  icons: {
    icon: "/favicon.svg",
  },
  openGraph: {
    title: "LiveStrikeMap - Real-Time OSINT Conflict Monitor",
    description:
      "Real-time OSINT conflict monitoring dashboard with tactical map visualization. Track strikes, military activity, and geopolitical developments.",
    type: "website",
    siteName: "LiveStrikeMap",
    locale: "en_US",
  },
  twitter: {
    card: "summary",
    title: "LiveStrikeMap - Real-Time OSINT Conflict Monitor",
    description:
      "Real-time OSINT conflict monitoring dashboard with tactical map visualization.",
  },
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://livestrikemap.netlify.app",
  ),
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${rajdhani.variable} ${jetbrainsMono.variable} ${orbitron.variable}`}
    >
      <body className="min-h-screen bg-tactical-bg font-rajdhani">
        <TacticalBackground>
          {children}
          {/* Global disclaimer footer */}
          <footer className="border-t border-tactical-green/10 bg-tactical-bg/90 px-4 py-3 text-center backdrop-blur-sm">
            <p className="font-jetbrains text-[10px] leading-relaxed tracking-wide text-tactical-muted/60">
              Data sourced from open-source intelligence. Not affiliated with
              any government. For informational purposes only.{" "}
              <Link
                href="/about#disclaimers"
                className="text-tactical-green/50 transition-colors hover:text-tactical-green"
              >
                Full disclaimers
              </Link>
            </p>
          </footer>
        </TacticalBackground>
      </body>
    </html>
  );
}
