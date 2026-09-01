import type { Metadata } from "next";
import { ParksView } from "@/components/parks/parks-view";

export const metadata: Metadata = {
  title: "Parks | Atfal Alburhan",
};

export default function ParksPage() {
  return <ParksView />;
}
