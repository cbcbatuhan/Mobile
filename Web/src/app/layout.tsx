import type { Metadata } from "next";
import { Fredoka, Montserrat, Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin", "latin-ext"],
  variable: "--font-poppins",
  weight: ["400", "500", "600", "700"],
});

const montserrat = Montserrat({
  subsets: ["latin", "latin-ext"],
  variable: "--font-montserrat",
  weight: ["500", "600", "700"],
});

/* Bubbleboddy/Bubblebody Google Fonts’ta yok; benzer sıcak görünüm için Fredoka kullanılıyor. Yerel woff2 eklendiğinde localFont ile değiştirilebilir. */
const bubblebody = Fredoka({
  subsets: ["latin", "latin-ext"],
  variable: "--font-bubblebody",
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "AnimaBuddy — Evcil hayvan bakımında güvenli bağlantı",
  description:
    "AnimaBuddy; evcil hayvan sahipleri, veteriner hekimler ve bakıcılar arasında güvenli, düzenli ve anlaşılır iletişim sunar.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="tr"
      className={`${poppins.variable} ${montserrat.variable} ${bubblebody.variable} h-full`}
    >
      <body className="min-h-full w-full min-w-0 max-w-full overflow-x-hidden">{children}</body>
    </html>
  );
}
