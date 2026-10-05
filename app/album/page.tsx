import { AlbumExperience } from "@/components/album/AlbumExperience";

const slug = process.env.NEXT_PUBLIC_ALBUM_SLUG ?? "annelise-e-carlos-2027";

export default function AlbumHomePage() {
  return <AlbumExperience slug={slug} />;
}
