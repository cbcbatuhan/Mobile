import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "AnimaBuddy Console",
  description: "AnimaBuddy platform yönetim konsolu",
  robots: { index: false, follow: false },
};

export default function ConsoleRootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <div className="min-h-full bg-slate-950 text-slate-100 antialiased">{children}</div>;
}
