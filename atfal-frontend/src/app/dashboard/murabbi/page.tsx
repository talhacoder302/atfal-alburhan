import type { Metadata } from "next";
import { RoleUsersView } from "@/components/users/role-users-view";

export const metadata: Metadata = {
  title: "Murabbi | Atfal Alburhan",
};

export default function MurabbiPage() {
  return (
    <RoleUsersView
      role="MURABBI"
      title="Murabbi"
      description="Mentors leading groups across the program."
      addLabel="Add Murabbi"
    />
  );
}
