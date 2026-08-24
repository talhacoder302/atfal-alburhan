import { apiClient } from "@/lib/api-client";
import type { User } from "@/types/auth";

export type LoginPayload = {
  email: string;
  password: string;
};

export const authApi = {
  login: (payload: LoginPayload) =>
    apiClient.post<{ user: User }>("/auth/login", payload),
  me: () => apiClient.get<{ user: User }>("/auth/me"),
  logout: () => apiClient.post<Record<string, never>>("/auth/logout"),
};
