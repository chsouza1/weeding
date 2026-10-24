import type { Metadata } from "next";
import { Cormorant_Garamond, Great_Vibes, Manrope, Pinyon_Script } from "next/font/google";
import "./globals.css";
import { getEventSettings } from "@/lib/server-event";
import { coupleNames, eventTitle } from "@/lib/event-settings";
import { formatDate } from "@/lib/format";
import { EventProvider } from "@/components/site/EventProvider";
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

const welcomeScript = Great_Vibes({
  variable: "--font-great-vibes",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getEventSettings();
  const names = coupleNames(settings);
  const title = eventTitle(settings);
  const description = settings
    ? `Casamento de ${names}, em ${formatDate(settings.eventDate)}, na ${settings.ceremonyLocation}. Recepção: ${settings.receptionLocation}.`
    : "Celebre conosco. Consulte os detalhes do casamento e confirme sua presença.";
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: title, template: `%s | ${names}` }, description,
    openGraph: { type: "website", locale: "pt_BR", title, description,
      images: [{ url: "/og-country.png", width: 1659, height: 948, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: ["/og-country.png"] },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settings = await getEventSettings();
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <body className={`${display.variable} ${sans.variable} ${script.variable} ${welcomeScript.variable}`}><ThemeProvider><EventProvider initialSettings={settings}>{children}</EventProvider></ThemeProvider></body>
    </html>
  );
}
