import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Project Action · Personal knowledge base",
  description: "Your journals, ideas and confirmed knowledge, with their original sources.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
