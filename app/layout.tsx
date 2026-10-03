import type { Metadata } from "next";
import { Cormorant_Garamond, Manrope, Pinyon_Script } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme/ThemeProvider";

const display = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const sans = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const script = Pinyon_Script({
  variable: "--font-pinyon",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  ),
  title: {
    default: "Annelise e Carlos — 10.04.27",
    template: "%s | Annelise e Carlos",
  },
  description:
    "Casamento de Annelise e Carlos, em 10 de abril de 2027, na Paróquia São Pedro, em Umbará.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    title: "Annelise e Carlos — 10.04.27",
    description:
      "10 de abril de 2027, na Paróquia São Pedro, no Umbará. A festa segue em Mandirituba.",
    images: [
      {
        url: "/og-country.png",
        width: 1659,
        height: 948,
        alt: "Annelise e Carlos — 10 de abril de 2027",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Annelise e Carlos — 10.04.27",
    description:
      "10 de abril de 2027, na Paróquia São Pedro, no Umbará. A festa segue em Mandirituba.",
    images: ["/og-country.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${display.variable} ${sans.variable} ${script.variable}`}><ThemeProvider>{children}</ThemeProvider></body>
    </html>
  );
}
