import type { Metadata } from "next";
import { Reddit_Sans } from "next/font/google";
import { Providers } from "@/providers/Providers";
import "./globals.css";

/** The website's typeface, so the admin reads as the same product. */
const redditSans = Reddit_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-reddit", display: "swap" });

export const metadata: Metadata = {
  title: "Little Champ — Admin",
  description: "Little Champ Classes administration",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={redditSans.variable}>
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
