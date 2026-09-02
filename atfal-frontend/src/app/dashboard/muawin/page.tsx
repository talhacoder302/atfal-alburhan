import type { Metadata } from "next";
import { RoleUsersView } from "@/components/users/role-users-view";

export const metadata: Metadata = {
  title: "Muawin | Atfal Alburhan",
};

export default function MuawinPage() {
  return (
    <RoleUsersView
      role="MUAWIN"
      title="Muawin"
      description="Assistants supporting Murabbi across the program."
      addLabel="Add Muawin"
    />
  );
}
