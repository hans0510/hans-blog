import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hans' Tech Lab",
  description:
    "A technical lab for programming notes, system sketches, and software experiments.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body>{children}</body>
    </html>
  );
}
