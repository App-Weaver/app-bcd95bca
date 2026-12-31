import { Analytics } from "@vercel/analytics/next";
import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Work_Sans } from "next/font/google";
import { UpdateNotice } from "@/components/update-notice";
import "./globals.css";

const barlowCondensed = Barlow_Condensed({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const workSans = Work_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Discards — Disc Golf Card Game",
  description:
    "Play a 9-hole disc golf course by pairing disc and throw cards with tactical effect cards on an interactive top-down hole map.",
};

export const viewport: Viewport = {
  themeColor: "#1F352B",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${barlowCondensed.variable} ${workSans.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col font-sans">
        {children}
        <UpdateNotice />
        <Analytics />
      </body>
    </html>
  );
}
