import type { Metadata, Viewport } from "next";
import { Unbounded } from "next/font/google";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

const unbounded = Unbounded({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-unbounded", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Acompanhamento", template: "%s" },
  description: "Cronograma, entregas e resultados em tempo real.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#05060A", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${unbounded.variable} ${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <div aria-hidden className="grid-bg" />
        {children}
      </body>
    </html>
  );
}
