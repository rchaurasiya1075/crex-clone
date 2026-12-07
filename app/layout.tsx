import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Crex Clone | Live Cricket Scores",
  description: "Live cricket scores, match updates, schedules - Crex inspired",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-crex-dark text-white antialiased">
        {children}
      </body>
    </html>
  );
}
