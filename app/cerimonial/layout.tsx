import type { Metadata } from "next";
import "./cerimonial.css";
export const metadata: Metadata = { title: "Área da cerimonialista", robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) { return children; }
