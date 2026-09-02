import type { Metadata } from "next";
import { InviteExperience } from "@/components/site/InviteExperience";

export const metadata: Metadata = { title: "Seu convite", robots: { index: false, follow: false } };
export default function InvitePage() { return <InviteExperience />; }
