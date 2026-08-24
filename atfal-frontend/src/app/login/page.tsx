import type { Metadata } from "next";
import { LoginView } from "@/components/auth/login-view";

export const metadata: Metadata = {
  title: "Sign in | Atfal Alburhan",
};

export default function LoginPage() {
  return <LoginView />;
}
