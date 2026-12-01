import type { Metadata, Viewport } from "next";
import { Space_Grotesk } from "next/font/google";
import "./globals.css";

const space = Space_Grotesk({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-space", display: "swap" });

export const metadata: Metadata = {
  title: { default: "ARTe · Clientes", template: "%s · ARTe" },
  description: "Cronograma e entregas da ARTe em tempo real.",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "ARTe", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = { themeColor: "#0A0A0A", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={space.variable}>
      <body>{children}</body>
    </html>
  );
}
