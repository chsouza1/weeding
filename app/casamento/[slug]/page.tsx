import { AlbumExperience } from "@/components/album/AlbumExperience";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Álbum do casamento",
  description: "Álbum privado para os convidados compartilharem as fotos do casamento.",
  robots: { index: false, follow: false },
};

export default async function WeddingAlbumPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <AlbumExperience slug={slug} />;
}
