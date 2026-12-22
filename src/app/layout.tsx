import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
  "https://jobai-india.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "JobAI India — Verified Jobs, Internships & Gov/PSU Notices",
  description:
    "Discover open internships, fresher roles, electrical, embedded, VLSI, software jobs, freelance work, and official Gov/PSU opportunities across India.",
  openGraph: {
    title: "JobAI India — Verified Jobs & Internships",
    description:
      "Permitted company boards, remote feeds, and official Gov/PSU notices across India — filter by domain, branch, batch year, and experience.",
    type: "website",
    locale: "en_IN",
    siteName: "JobAI India",
  },
  twitter: {
    card: "summary_large_image",
    title: "JobAI India — Verified Jobs & Internships",
    description:
      "Filter legitimate internships, fresher roles, engineering openings, and official Gov/PSU notices across India.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
