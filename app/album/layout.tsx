import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Álbum do casamento",
  description: "Álbum privado para os convidados compartilharem as fotos do casamento.",
  robots: { index: false, follow: false },
};

export default function AlbumLayout({ children }: { children: ReactNode }) {
  return children;
}
