import type { Metadata } from "next";
import { GuestbookExperience } from "@/components/site/GuestbookExperience";

export const metadata: Metadata = {
  title: "Mural de recados",
  description:
    "Leia os recados deixados pelos convidados para Annelise e Carlos.",
};

export default function GuestbookPage() {
  return <GuestbookExperience />;
}
