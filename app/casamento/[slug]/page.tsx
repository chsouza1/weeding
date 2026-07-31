import { AlbumExperience } from "@/components/album/AlbumExperience";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Álbum do casamento",
  description: "Compartilhe e reviva os melhores momentos do nosso casamento.",
};

export default async function WeddingAlbumPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <AlbumExperience slug={slug} />;
}
