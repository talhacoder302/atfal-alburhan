import type { Metadata } from "next";
import { ClassesView } from "@/components/classes/classes-view";

export const metadata: Metadata = {
  title: "Classes | Atfal Alburhan",
};

export default function ClassesPage() {
  return <ClassesView />;
}
