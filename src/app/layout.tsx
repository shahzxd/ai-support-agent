import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Support queue",
  description: "An AI agent triages support tickets and drafts replies. A person approves every reply.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
