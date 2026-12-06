import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Martabak Madura MANTAB — Menu & Order Notes WhatsApp",
  description:
    "Katalog menu digital Martabak Madura MANTAB dengan pilihan varian, stok real-time, dan kirim Order Notes otomatis ke WhatsApp.",
  icons: {
    icon: "/assets/icons/brand-mark.png",
    shortcut: "/assets/icons/brand-mark.png",
    apple: "/assets/icons/brand-mark.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#004e2f",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${plusJakartaSans.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#eef2ef] text-[#1a2420]">{children}</body>
    </html>
  );
}
