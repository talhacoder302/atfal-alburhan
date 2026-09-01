Atfal Alburhan admin frontend, built with [Next.js](https://nextjs.org) (App Router), TypeScript, Tailwind CSS, and shadcn/ui.

## Getting started

1. Copy the environment file and adjust if needed:

   ```bash
   cp .env.example .env.local
   ```

   `NEXT_PUBLIC_API_URL` must point at the backend's `/api/v1` base URL (default `http://localhost:3001/api/v1`).

2. Install dependencies and run the dev server:

   ```bash
   npm install
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000). The `dev`/`start` scripts pin the port with `-p 3000` so the frontend can't accidentally start on the backend's port (3001) — Next.js reads a `PORT` env var by default, and both apps happen to use a variable of that name, so an explicit flag is what actually prevents the collision. If 3000 is genuinely taken by something else, Next.js will fall back to the next free port; the backend's CORS config tolerates any `http://localhost:<port>` origin in development, so this doesn't require any manual sync (see the backend README).

## Phase 1: Authentication

- `/login` — Sign-in form (email + password) for the Super Admin.
- `/dashboard` — Authenticated landing page; redirects to `/login` if not signed in.
- `/` — Redirects to `/login`.

Session state is an httpOnly cookie set directly by the Express backend (cross-origin), so route protection is enforced client-side via `useCurrentUser()` (`src/hooks/use-auth.ts`), which calls `GET /auth/me` on load, and server-side by the backend on every request. There is no local/session storage of tokens.

### Key files

- `src/lib/api-client.ts` — centralized fetch wrapper (adds `credentials: "include"`, normalizes error shape).
- `src/lib/auth-api.ts` — auth-specific API calls (login/me/logout).
- `src/hooks/use-auth.ts` — `useCurrentUser()` and `useLogout()` (TanStack Query).
- `src/components/auth/login-view.tsx` — login page UI + form (React Hook Form + Zod).
- `src/components/dashboard/dashboard-shell.tsx` — authenticated app shell shared by all `/dashboard/*` routes via `src/app/dashboard/layout.tsx`: a collapsible left sidebar (shadcn's `sidebar` block — brand mark, nav, keyboard shortcut `⌘/Ctrl+B`, collapses to an icon rail on desktop, becomes a slide-over drawer on mobile) with the auth gate, plus a slim top bar (sidebar toggle + current section title) and a user menu (avatar, name, email, Log out) in the sidebar footer.

## Phase 2: User Management

- `/dashboard/users` — Users list (search, role/status filters, pagination) with Add/Edit/View/Activate-Deactivate/Delete, visible only to `SUPER_ADMIN` (hidden from the nav and redirected away for any other role, matching the backend's authorization).
- Roles are centralized in `src/lib/roles.ts` (`ROLES`, `ROLE_LABELS`) — mirrors the backend's role list.

### Key files

- `src/lib/users-api.ts` — centralized API service for user management (list/get/create/update/setStatus/remove).
- `src/hooks/use-users.ts` — TanStack Query hooks (`useUsersList`, `useCreateUser`, `useUpdateUser`, `useSetUserStatus`, `useDeleteUser`); mutations invalidate the users list on success.
- `src/components/users/users-view.tsx` — the Users page: filters, table, pagination, loading/empty/error states.
- `src/components/users/user-form-dialog.tsx` — Add/Edit dialog (React Hook Form + Zod); password is required on create, optional on edit.
- `src/components/users/delete-user-dialog.tsx`, `user-view-dialog.tsx` — delete confirmation and read-only details dialogs.
- Toasts use `sonner` (`src/components/ui/sonner.tsx`, mounted in the root layout) for success/error feedback on every mutation.

### Design system

The dashboard uses a small custom token set on top of shadcn's defaults, defined in `src/app/globals.css`:

- `--brand` / `--brand-foreground` — the single accent color (a muted indigo) used for active nav state, links, icon accents, and focus rings. Buttons stay neutral (near-black) by design.
- `--success` / `--success-foreground` — semantic color for the "Active" status dot only; deliberately not reused elsewhere so the brand isn't "all green."
- The neutral scale (`--background`, `--muted`, `--border`, etc.) carries a very slight cool/slate tint (low-chroma OKLCH) instead of pure gray, and the sidebar/canvas uses a soft off-white distinct from the white content cards (via the sidebar's `variant="inset"`) for depth.
- Per-role accents live in `src/lib/roles.ts` (`ROLE_BADGE_STYLES`, `ROLE_AVATAR_STYLES`, `ROLE_DOT_STYLES`) — each role gets a distinct, low-saturation color (violet/sky/teal/amber/indigo/rose) so roles are scannable at a glance in the table, avatars, and the role picker.
- Shared presentational pieces: `src/components/users/role-badge.tsx`, `status-indicator.tsx` (colored dot + label), `user-avatar.tsx` (initials, role-tinted).

## Phase 3: Cities & Parks

- `/dashboard/cities` — Cities list (search, status filter, pagination) with Add/Edit/Activate-Deactivate/Delete and a "Parks" count column; visible only to `SUPER_ADMIN` (same nav-hiding + redirect pattern as Users). "Cities" is now clickable in the sidebar; "Parks" stays a locked "Soon" item since it isn't a standalone page in this phase — parks are managed from within a city.
- `/dashboard/cities/[cityId]` — City detail: city name/status header with Edit/Activate-Deactivate actions, and a self-contained Parks table scoped to that city (its own search, status filter, pagination, Add/Edit/Activate-Deactivate/Delete). The park form's City field defaults to the current city but can be changed (parks can be reassigned).

### Key files

- `src/lib/cities-api.ts`, `src/lib/parks-api.ts` — centralized API services, same shape as `users-api.ts`.
- `src/hooks/use-cities.ts`, `src/hooks/use-parks.ts` — TanStack Query hooks. Park mutations invalidate **both** the parks query and the cities query, since a city's `parksCount` (shown on the cities list and the city detail header) depends on park data.
- `src/components/cities/cities-view.tsx`, `city-detail-view.tsx` — the two pages' content.
- `src/components/cities/city-form-dialog.tsx`, `src/components/parks/park-form-dialog.tsx` — Add/Edit dialogs.
- `src/components/cities/delete-city-dialog.tsx`, `src/components/parks/delete-park-dialog.tsx` — delete confirmations; surface the backend's "still has parks" guard as a toast when a city delete is rejected.
- `src/hooks/use-stable-value.ts` — small hook used by all three delete-confirmation dialogs (Users/Cities/Parks) so the dialog keeps showing the target's name while it fades out, instead of flashing blank once the underlying state clears to `null` mid-animation. Fixed as part of this phase after noticing the flash on the City delete dialog; applied to the pre-existing User delete dialog too since it had the same latent issue.

## Phase 4: Groups

- Extends the hierarchy one level: `City → Park → Group`. There is **no standalone Groups page** — Groups only exist nested inside a Park, reached via City → Park → Groups, per the brief ("don't create a separate confusing standalone group workflow"). The sidebar's "Groups" item stays a locked "Soon" placeholder for that reason.
- `/dashboard/cities/[cityId]/parks/[parkId]` — new Park detail page (didn't exist before this phase): park name/status header with Edit/Activate-Deactivate, a "Back to {City}" link, and a self-contained Groups table scoped to that park (its own search, status filter, pagination, Add/Edit/Activate-Deactivate/Delete). The Group form has name, optional description (`Textarea`), and an "active on creation" switch — no park picker, since the park is fixed by the page you're on.
- `city-detail-view.tsx`'s Parks table now links each park name to its detail page (previously parks were only editable inline via dialogs, with no drill-down), added a "View details" row action, and a "Groups" count column — mirroring the same pattern City list already used for park counts.

### Key files

- `src/lib/groups-api.ts`, `src/hooks/use-groups.ts` — same shape as the Parks equivalents. Group mutations invalidate both the groups query and the parks query, since a park's `groupsCount` (shown on the park detail header and the city detail Parks table) depends on group data.
- `src/hooks/use-parks.ts` gained `usePark(id)` (single-park fetch), mirroring `useCity(id)` — needed for the new Park detail page.
- `src/components/parks/park-detail-view.tsx` — the new page's content.
- `src/components/groups/group-form-dialog.tsx`, `delete-group-dialog.tsx` — Add/Edit and delete-confirmation; the backend's "inactive park" and "duplicate name in this park" errors surface as toasts (and inline on the name field for duplicates).
- Added shadcn's `textarea` component for the description field.

## Phase 5: Murabbi & Muawin Management

- Extends the hierarchy one level further: `City → Park → Group → Murabbi (+ Muawin)`. There is **no standalone Murabbi/Muawin page** — the team is managed from inside the existing Group detail page, per the brief. The sidebar's "Murabbi"/"Muawin"/"Teams" items stay locked "Soon" placeholders for that reason.
- `/dashboard/cities/[cityId]/parks/[parkId]/groups/[groupId]` — new Group detail page (didn't exist before this phase): group name/status header with Edit/Activate-Deactivate, a "Back to {Park}" link, a Murabbi card (empty state with "Assign Murabbi", or the current Murabbi with Change/Remove), and a Muawin card (list with per-row Remove, "Assign Muawin" disabled until a Murabbi exists).
- `park-detail-view.tsx`'s Groups table now links each group name to its detail page and gained a "View details" row action, mirroring the Phase 4 Parks-table pattern.
- Assigning/changing a Murabbi or Muawin opens `UserPickerDialog` — a searchable list scoped to the correct role and `status: active`, built directly on the existing Phase 2 `useUsersList` hook. Wrong-role and inactive users are excluded **by construction** (they can't be searched into existence), which is a stronger guarantee than a reactive validation error. Removing a Murabbi/Muawin goes through a shared `ConfirmDialog` before the mutation fires.

### Key files

- `src/lib/groups-api.ts` gained `assignMurabbi`/`removeMurabbi`/`assignMuawin`/`removeMuawin`; `src/lib/api-client.ts` gained a missing `put` method (needed for the "replace Murabbi" call).
- `src/hooks/use-groups.ts` gained `useGroup(id)` (single fetch, mirrors `usePark`/`useCity`) and the four team mutations. All four invalidate every cached group detail (not just the current one), since assigning a Muawin can silently move them out of a *different* group's cached team.
- `src/components/groups/group-detail-view.tsx` — the new page's content (Murabbi/Muawin cards).
- `src/components/groups/user-picker-dialog.tsx` — the reusable eligible-user search dialog described above.
- `src/components/shared/confirm-dialog.tsx` — generic confirm-before-acting dialog, used for both "Remove Murabbi" and "Remove Muawin" instead of two more near-duplicate dialog components.
- Backend note: removing or replacing a group's Murabbi now cascades to deactivate their Muawin assignments for that group — found missing and fixed during this phase's browser testing (see the backend README's Phase 5 section).

## Phase 6: Atfal / Students Management

- Extends the hierarchy one level further: `City → Park → Group → Atfal`. Students are managed two ways, both required by the brief: a standalone `/dashboard/atfal` page (cross-group, sortable/filterable/searchable table — the same template `UsersView` established), and a nested "Atfal" section inside the existing Group detail page, alongside the Phase 5 Murabbi/Muawin cards. The sidebar's "Atfal" item is now unlocked (added to `IMPLEMENTED_HREFS` in `dashboard-shell.tsx`); "Murabbi"/"Muawin"/"Teams" stay locked "Soon" placeholders since those still have no standalone page.
- `src/lib/gender.ts` — a small `GENDERS`/`GENDER_LABELS` lookup mirroring `lib/roles.ts`'s shape, used by the gender `Select` in the student form and everywhere a gender needs a human-readable label.
- `src/components/students/student-form-dialog.tsx` handles both surfaces with one component: pass a `groupId` prop (used from the Group detail page) to fix and hide the Group field entirely, or omit it (used from the standalone Atfal page) to show a Group `Select` sourced from `useGroupsList({status:"active", ...})`. Editing never shows the Group field at all — group changes only happen through the dedicated "Move to another group" flow, matching the backend's separate move endpoint.
- Date of birth uses a plain `<Input type="date">` rather than a calendar/popover component — no calendar UI existed in this codebase yet, and a native date input is arguably better UX than a month-by-month calendar picker for typing a birth date from memory. `max` is set to today to block future dates client-side (the backend re-validates regardless).
- `src/components/students/move-student-dialog.tsx` is a search-and-click group picker, directly modeled on Phase 5's `UserPickerDialog` (search box, debounced, click a row to act immediately — no separate confirm step, since a move is easy to undo by moving back).
- `src/components/students/student-view-dialog.tsx` is a read-only details dialog (View action), separate from the edit form, matching the existing `UserViewDialog` pattern. There is no "Delete" button in either the Atfal page or the Group detail Atfal section — the backend supports a soft-delete endpoint for future use, but the brief's frontend action list didn't ask for it, so it isn't exposed yet.

### Key files

- `src/types/student.ts`, `src/lib/students-api.ts`, `src/hooks/use-students.ts` — same shape as the Groups equivalents. Because moving a student can affect two different `group`-filtered list queries (source and destination) at once, every students mutation invalidates the whole `["students"]` query key rather than trying to target specific cached lists.
- `src/components/students/students-view.tsx` — the standalone Atfal page's content; table, search, group filter, status filter, and pagination footer are a direct copy of `UsersView`'s pattern with Users-specific pieces (role filter, RoleBadge) swapped for Students-specific ones (group filter, gender column).
- `src/components/groups/group-detail-view.tsx` gained a third card (Atfal) with its own compact search/status-filter/pagination scoped to `group: groupId` — same data-fetching shape as the standalone page but rendered as a condensed in-card list instead of a full table, to fit alongside the Murabbi/Muawin cards on one page. Murabbi/Muawin state and handlers were left untouched; the new Atfal state/handlers were added alongside them.
- `src/app/dashboard/atfal/page.tsx` — thin server component wrapper, same pattern as `cities/page.tsx`.

## Phase 7: Class Management

- Extends the hierarchy: `City → Park → { Groups, Classes }`, with `Class → Class Dates` below that. Classes are managed two ways: a standalone `/dashboard/classes` page and a nested "Classes" section on the **Park** detail page (`park-detail-view.tsx`), which now shows Park info, then Groups, then Classes, in that order. The Group detail page has **no** Classes section — it shows only Murabbi, Muawin, and Atfal. The sidebar's "Classes" item lives in the Programs section, unlocked via `IMPLEMENTED_HREFS`.
- **Revision history** (two corrections applied in sequence, both already reflected in the code as shown):
  1. An earlier version had a "Class Days" two-option `Select` (`lib/schedule.ts`, since deleted) and a free-text Location field. Both were removed — a Class now has real scheduled dates instead of an inferred weekly pattern, and Location is never user-entered.
  2. Classes were then created from inside a **Group's** detail page with a `groupId` prop and a Park→Group cascade picker on the standalone page — which was **wrong**: it meant the same recurring class had to be recreated once per Group. `ClassFormDialog` was rewritten to take a `parkId` prop instead of `groupId`, and the standalone page's create flow lost its Group-picker step entirely (`GroupPickerDialog` is no longer imported here at all) — creating a class now only ever asks for a Park, nothing below it.
- **Location is a disabled, read-only `Input`** showing whichever Park is currently known: `activeClass.park.name` in edit mode, the fixed park's name (fetched via `usePark(parkId)`) when created from a Park's page, or the selected Park when created from the standalone page. There is no path through the form where a location string can be typed or submitted; the backend ignores a `location` key in the payload entirely.
- **Start/end time default to `"06:00"`/`"07:00"`**, remaining plain, editable `<Input type="time">` fields.
- **Creating a Class no longer closes the dialog** — `ClassFormDialog` tracks an internal `createdClass` state; on success the dialog stays open, flips into the same "edit + manage dates" view used for an existing class, and the Park field / "Active on creation" switch disappear, letting the admin add scheduled dates immediately.
- `src/components/classes/class-dates-section.tsx` is unaffected by the Park-ownership change — it only ever needed a `classId`, never a Group or Park.
- `src/components/classes/classes-view.tsx`'s filter bar dropped its Group level — it's now City → Park (two levels, each narrowing the next) plus Status, since Class has no Group relationship to filter by any more. The table's "Group" column was replaced with "Park".
- There is still no "Delete"/"Remove" action anywhere in the Classes UI.

### Key files

- `src/types/class.ts` — `Class.group` (a `ClassGroupRef`) was replaced with `Class.park` (a `ClassParkRef = { _id, name, isActive, city? }`), one level shallower than the old `group.park.city` chain. `ListClassesParams`/`CreateClassPayload` lost `group`, keeping only `park`.
- `src/components/classes/class-form-dialog.tsx` — rewritten: no `GroupPickerDialog`, no `selectedGroup`/`groupError` state; a plain `Select` (sourced from `useParksList`) is the only picker needed, shown only when neither editing nor a fixed `parkId` is given.
- `src/components/groups/group-detail-view.tsx` — the entire Classes card (state, handlers, JSX, dialogs) was removed; Murabbi/Muawin/Atfal state and handlers were left untouched.
- `src/components/parks/park-detail-view.tsx` gained the Classes card that used to live on Group detail — same compact search/status-filter/pagination shape as the Atfal-in-Group card, scoped to `park: parkId` instead of `group: groupId`.
- `src/app/dashboard/classes/page.tsx` — unchanged, thin server component wrapper.

## Phase 8: Attendance Management

- Attendance is reached two ways, both landing on the same view: the standalone `/dashboard/attendance` page (Attendance → select Park → select Class → pick a session from its history), and directly from `park-detail-view.tsx`'s Classes card → a Class's edit dialog → `class-dates-section.tsx`'s new "Take attendance" link next to each scheduled date. Both routes end at `/dashboard/attendance/sessions/[classDateId]` — there is only one attendance-taking component, not two parallel workflows. The sidebar's "Attendance" item (Operations section) is unlocked via `IMPLEMENTED_HREFS` in `dashboard-shell.tsx`; it already existed as a locked "Soon" placeholder from an earlier phase.
- `src/components/attendance/attendance-view.tsx` is the Park→Class selector + session-history landing page: cascading `Select`s (Park, then Class — disabled until a Park is chosen, exactly like the Group→Atfal and City→Park cascades in earlier phases), then a list of every scheduled `ClassDate` for the chosen Class as a clickable card (`isTaken` badge, present/absent/leave counts, percentage), sourced from `useClassSessions(classId)`. Selecting a Park resets the Class selection. Initial Park/Class can be seeded from `?park=&class=` query params, which is how the "Back to sessions" link from the session view restores context after a direct Take-attendance visit.
- `src/components/attendance/attendance-session-view.tsx` is the core "take attendance" screen: summary cards (total eligible, present/absent/leave, percentage), a search box, Group and Status filters, bulk actions (Mark all Present/Absent, Selected → Present/Absent/Leave), and a searchable/filterable student table (Student | Group | Status buttons | Remarks input). Every interaction — an individual status click, a bulk action, typing a remark — only updates a local `draft` state (`Record<studentId, {status, remarks}>`); nothing reaches the server until the explicit "Save Attendance" button in a fixed bottom bar is pressed, which shows a live "`X of Y marked`" count. Filters operate on a `visibleStudents` list computed from `draft` + the full eligible roster, so filtering never discards or mutates the underlying draft — switching a filter back always shows prior in-progress marks intact.
- The `draft` is seeded from the freshly-fetched session exactly once per `classDateId`, using the same "guarded render-time initialization" pattern used elsewhere in this codebase (`wasOpen`-style ref/state guards) instead of a `useEffect`, avoiding the `react-hooks/set-state-in-effect` lint rule while still re-seeding correctly when navigating from one session straight to another.
- Present is the pre-selected default status for every eligible student on a fresh (never-saved) session, per the brief — but every status remains one click away, and marking is fully overridable before saving.
- `src/hooks/use-attendance.ts` — `useSaveAttendance()` writes the mutation's response straight into the `["attendance","session",classDateId]` query cache with `queryClient.setQueryData` (no refetch needed, since the save endpoint already returns the same shape a `GET` would) and invalidates the `class-sessions` history query so the history list picks up the new counts next time it's viewed.
- Non-SUPER_ADMIN users are redirected away from both `/dashboard/attendance` and any session URL — same `router.replace("/dashboard")` guard pattern used on every other SUPER_ADMIN-only page.

### Key files

- `src/lib/attendance.ts`, `src/types/attendance.ts`, `src/lib/attendance-api.ts` — status enum/labels/badge styles, response types mirroring the backend exactly, and the three-call API client (`getClassSessions`, `getSession`, `saveAttendance`).
- `src/app/dashboard/attendance/page.tsx` and `src/app/dashboard/attendance/sessions/[classDateId]/page.tsx` — thin server component wrappers; the latter is a new dynamic route (`npx next typegen` was re-run after adding it).
- `src/components/classes/class-dates-section.tsx` gained a `dateId` prop on `DateRow` and a "Take attendance" `Link` (`CalendarCheck` icon) next to the existing remove button in every date row — the only change needed to wire up the direct Park → Class → Date entry point.
- `src/components/dashboard/dashboard-shell.tsx` — `"/dashboard/attendance"` added to `IMPLEMENTED_HREFS`; the nav item itself was already defined from an earlier phase.

## Learn more

- [Next.js Documentation](https://nextjs.org/docs)
- [TanStack Query](https://tanstack.com/query/latest)
- [shadcn/ui](https://ui.shadcn.com)
