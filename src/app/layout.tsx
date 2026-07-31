import type { Metadata } from "next";
import { Geist, Geist_Mono, Rajdhani } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const rajdhani = Rajdhani({
  variable: "--font-rajdhani",
  subsets: ["latin", "devanagari"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Saarthi — Talk to Any Website",
  description:
    "A website-agnostic voice copilot that understands visible interfaces, explains pages, and guides people to the right control.",
  metadataBase: new URL(process.env.SAARTHI_SITE_URL || "http://localhost:3000"),
  openGraph: {
    title: "Saarthi — Talk to Any Website",
    description: "One script gives any website a natural voice interface.",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Saarthi highlighting a control on a website" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Saarthi — Talk to Any Website",
    description: "One script gives any website a natural voice interface.",
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${rajdhani.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
