import type { Metadata } from "next";
import { StudentsView } from "@/components/students/students-view";

export const metadata: Metadata = {
  title: "Atfal | Atfal Alburhan",
};

export default function AtfalPage() {
  return <StudentsView />;
}
