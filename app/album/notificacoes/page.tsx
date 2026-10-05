import { AlbumExperience } from "@/components/album/AlbumExperience";
import type { Metadata } from "next";

const slug = process.env.NEXT_PUBLIC_ALBUM_SLUG ?? "annelise-e-carlos-2027";

export const metadata: Metadata = {
  title: "Notificações do álbum",
};

export default function AlbumNotificationsPage() {
  return <AlbumExperience slug={slug} surface="notifications" />;
}
