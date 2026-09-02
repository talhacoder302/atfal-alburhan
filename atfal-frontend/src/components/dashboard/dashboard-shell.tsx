"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Baby,
  Building2,
  CalendarCheck,
  CalendarDays,
  ChevronsUpDown,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  LogOut,
  ShieldCheck,
  Trees,
  UserCog,
  Users as UsersIcon,
  UsersRound,
} from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { useCurrentUser, useLogout } from "@/hooks/use-auth";
import { hasPermission, PERMISSIONS, type Permission } from "@/lib/permissions";
import { ROLE_LABELS, type Role } from "@/lib/roles";
import { getInitials } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Omit for items every authenticated user can see (e.g. the Dashboard home). */
  requiredPermission?: Permission;
};

type NavSection = {
  label: string;
  items: NavItem[];
};

const NAV_SECTIONS: NavSection[] = [
  {
    label: "Overview",
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Administration",
    items: [{ href: "/dashboard/users", label: "Users", icon: UsersIcon, requiredPermission: PERMISSIONS.USERS_MANAGE }],
  },
  {
    label: "Programs",
    items: [
      { href: "/dashboard/cities", label: "Cities", icon: Building2, requiredPermission: PERMISSIONS.CITIES_READ },
      { href: "/dashboard/parks", label: "Parks", icon: Trees, requiredPermission: PERMISSIONS.PARKS_READ },
      { href: "/dashboard/groups", label: "Groups", icon: FolderKanban, requiredPermission: PERMISSIONS.GROUPS_READ },
      { href: "/dashboard/classes", label: "Classes", icon: CalendarDays, requiredPermission: PERMISSIONS.CLASSES_READ },
      { href: "/dashboard/teams", label: "Teams", icon: UsersRound, requiredPermission: PERMISSIONS.GROUPS_READ },
    ],
  },
  {
    label: "People",
    items: [
      { href: "/dashboard/murabbi", label: "Murabbi", icon: GraduationCap, requiredPermission: PERMISSIONS.USERS_MANAGE },
      { href: "/dashboard/muawin", label: "Muawin", icon: UserCog, requiredPermission: PERMISSIONS.USERS_MANAGE },
      { href: "/dashboard/atfal", label: "Atfal", icon: Baby, requiredPermission: PERMISSIONS.ATFAL_READ },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/dashboard/attendance", label: "Attendance", icon: CalendarCheck, requiredPermission: PERMISSIONS.ATTENDANCE_READ },
      { href: "/dashboard/activities", label: "Activities", icon: Activity, requiredPermission: PERMISSIONS.ACTIVITIES_READ },
      { href: "/dashboard/reports", label: "Reports", icon: BarChart3, requiredPermission: PERMISSIONS.REPORTS_READ },
    ],
  },
];

const IMPLEMENTED_HREFS = new Set([
  "/dashboard",
  "/dashboard/users",
  "/dashboard/cities",
  "/dashboard/parks",
  "/dashboard/groups",
  "/dashboard/teams",
  "/dashboard/murabbi",
  "/dashboard/muawin",
  "/dashboard/atfal",
  "/dashboard/classes",
  "/dashboard/attendance",
  "/dashboard/activities",
  "/dashboard/reports",
]);

function isNavItemActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: user, isLoading, isError } = useCurrentUser();
  const logoutMutation = useLogout();

  useEffect(() => {
    if (!isLoading && (!user || isError)) {
      router.replace("/login");
    }
  }, [isLoading, user, isError, router]);

  if (isLoading || !user) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const activeItem = NAV_SECTIONS.flatMap((section) => section.items).find(
    (item) => IMPLEMENTED_HREFS.has(item.href) && isNavItemActive(pathname, item.href)
  );
  const currentLabel = activeItem?.label ?? "Dashboard";

  return (
    <SidebarProvider>
      <Sidebar collapsible="icon" variant="inset">
        <SidebarHeader>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton size="lg" render={<Link href="/dashboard" />}>
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand text-brand-foreground">
                  <ShieldCheck className="size-4.5" />
                </div>
                <div className="grid flex-1 text-left leading-tight">
                  <span className="truncate text-[13px] font-semibold tracking-tight">
                    Atfal Alburhan
                  </span>
                  <span className="truncate text-[11px] text-sidebar-foreground/60">
                    Admin Console
                  </span>
                </div>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          {NAV_SECTIONS.map((section) => {
            const visibleItems = section.items.filter(
              (item) => !item.requiredPermission || hasPermission(user.role, item.requiredPermission)
            );
            if (visibleItems.length === 0) return null;

            return (
              <SidebarGroup key={section.label}>
                <SidebarGroupLabel>{section.label}</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {visibleItems.map((item) => {
                      const implemented = IMPLEMENTED_HREFS.has(item.href);
                      const active = implemented && isNavItemActive(pathname, item.href);

                      if (!implemented) {
                        return (
                          <SidebarMenuItem key={item.href}>
                            <SidebarMenuButton disabled className="text-sidebar-foreground/50">
                              <item.icon />
                              <span>{item.label}</span>
                            </SidebarMenuButton>
                            <SidebarMenuBadge className="text-[10px] font-medium text-sidebar-foreground/40">
                              Soon
                            </SidebarMenuBadge>
                          </SidebarMenuItem>
                        );
                      }

                      return (
                        <SidebarMenuItem key={item.href}>
                          <SidebarMenuButton
                            render={<Link href={item.href} />}
                            isActive={active}
                            tooltip={item.label}
                            className={
                              active
                                ? "bg-brand/10 font-medium text-brand hover:bg-brand/15 hover:text-brand"
                                : undefined
                            }
                          >
                            <item.icon />
                            <span>{item.label}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      );
                    })}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            );
          })}
        </SidebarContent>

        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <SidebarMenuButton
                      size="lg"
                      className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
                    />
                  }
                >
                  <Avatar className="size-8 rounded-lg">
                    <AvatarFallback className="rounded-lg bg-brand/15 font-medium text-brand">
                      {getInitials(user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid flex-1 text-left leading-tight">
                    <span className="truncate font-medium">{user.name}</span>
                    <span className="truncate text-xs text-sidebar-foreground/60">
                      {ROLE_LABELS[user.role as Role] ?? user.role}
                    </span>
                  </div>
                  <ChevronsUpDown className="ml-auto size-4 text-sidebar-foreground/50" />
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="end" className="w-(--anchor-width) min-w-56">
                  <div className="flex flex-col px-1.5 py-1">
                    <span className="text-sm font-medium text-foreground">{user.name}</span>
                    <span className="text-xs text-muted-foreground">{user.email}</span>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={logoutMutation.isPending}
                    onClick={() => logoutMutation.mutate()}
                  >
                    {logoutMutation.isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <LogOut className="size-4" />
                    )}
                    Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2.5 border-b px-4">
          <SidebarTrigger />
          <Separator orientation="vertical" className="h-5" />
          <span className="text-sm text-muted-foreground">Dashboard</span>
          {currentLabel !== "Dashboard" && (
            <>
              <span className="text-sm text-muted-foreground/50">/</span>
              <span className="text-sm font-medium">{currentLabel}</span>
            </>
          )}
        </header>
        <div className="flex-1 bg-muted/40 p-4 sm:p-6 lg:p-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
