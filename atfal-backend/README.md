# Atfal Alburhan Backend

Node.js + Express + MongoDB (Mongoose) API.

## Getting started

1. Copy the environment file and fill in real values:

   ```bash
   cp .env.example .env
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Seed the Super Admin (idempotent — safe to re-run):

   ```bash
   npm run seed:super-admin
   ```

   Optionally seed demo data (idempotent — safe to re-run). This adds 5 cities
   (Lahore, Karachi, Peshawar, Islamabad, Rawalpindi) × 5 parks × 5 groups. Every park gets a Park
   Admin and a weekly class ("Week 1", "Week 2", …) for every Sunday from
   6 Sep 2026 up to the day you run it (one completed session each, with
   attendance taken for every Atfal — re-run it later to add the newer
   weeks), and every group gets
   1 Murabbi, 2 Muawin and 8 students. All demo
   accounts use `@atfal.demo` emails (e.g. `parkadmin.lhr.p1@atfal.demo`,
   `murabbi.lhr.p1.g1@atfal.demo`, `muawin1.lhr.p1.g1@atfal.demo`) and the
   password from `SEED_DEMO_PASSWORD` (default `Atfal@12345`):

   ```bash
   npm run seed:demo
   ```

4. Start the server:

   ```bash
   npm start
   ```

## Environment variables

| Variable | Description |
| --- | --- |
| `NODE_ENV` | `development` \| `production` |
| `PORT` | Port the server listens on |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign auth JWTs — keep private, use a long random value |
| `JWT_EXPIRES_IN` | JWT lifetime (default `7d`) |
| `SUPER_ADMIN_NAME` | Used only by `npm run seed:super-admin` |
| `SUPER_ADMIN_EMAIL` | Used only by `npm run seed:super-admin` |
| `SUPER_ADMIN_PASSWORD` | Used only by `npm run seed:super-admin` |
| `SEED_DEMO_PASSWORD` | Password for demo accounts created by `npm run seed:demo` (default `Atfal@12345`) |
| `FRONTEND_URL` | Origin(s) allowed for CORS + cookies — comma-separated if more than one |

### Avoiding a port clash with the frontend

Both this backend and the Next.js frontend read a `PORT` env var. The frontend's `dev`/`start` scripts pin an explicit `-p 3000` for exactly this reason — without it, `next dev` would fall back to reading `PORT` from its environment, and if that ever gets set to `3001` (this backend's port, e.g. via a shared shell or a future orchestration script), the two servers would fight over the same port. Keep the frontend's explicit `-p` flag when changing its scripts, and keep this backend's `PORT` distinct from whatever port the frontend uses.

Separately, `src/config/express.js` doesn't hard-fail if the frontend ends up on an unexpected port: in development (`NODE_ENV !== 'production'`), any `http://localhost:<port>` or `http://127.0.0.1:<port>` origin is allowed regardless of `FRONTEND_URL`. In production, only the origin(s) listed in `FRONTEND_URL` are allowed.

## Phase 1: Authentication

- Only the `SUPER_ADMIN` role is active; there is no public registration endpoint. Admin accounts are bootstrapped via `npm run seed:super-admin`, which reads `SUPER_ADMIN_NAME`/`SUPER_ADMIN_EMAIL`/`SUPER_ADMIN_PASSWORD` and is a no-op if that email already exists.
- Passwords are hashed with `bcryptjs` before being saved (`src/models/users.js`); the hash is never returned in API responses (`select: false` + a `toJSON` transform).
- Sessions are stateless JWTs (`src/utils/jwt.js`), delivered via an `httpOnly`, `sameSite=lax` cookie (`secure` in production). There is no token in the JSON response body.
- Inactive users (`isActive: false`) cannot log in, and existing sessions for since-deactivated users are rejected on every request.

### Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/login` | none | `{ email, password }` → sets the session cookie, returns the safe user object |
| `GET` | `/api/v1/auth/me` | required | Returns the current authenticated user |
| `POST` | `/api/v1/auth/logout` | none | Clears the session cookie |

### Reusable middleware

- `src/middelwares/auth.js` — `authenticate`: verifies the JWT (cookie or `Authorization: Bearer`), loads the user, rejects if missing/expired/inactive.
- `src/middelwares/roles.js` — `checkRole(...roles)`: generic role gate (SUPER_ADMIN always passes); ready to protect future RBAC-scoped routes.

## Phase 2: User Management

- Centralized, RBAC-ready roles live in `src/utils/roles.js` (`ROLES`, `ROLE_VALUES`): `SUPER_ADMIN`, `MARKAZI_TEAM`, `MASOOL`, `PARK_ADMIN`, `ADMIN_TEAM`, `MURABBI`, `MUAWIN`, `IT_TEAM`, `KHIDMAT_TEAM`. The `User` model's `role` field is an `enum` of these values (replacing the old unused `"Student"` default from before the role system existed).
- Only `SUPER_ADMIN` can manage users — every write on `/users` is guarded by `authenticate` + `checkRole(ROLES.SUPER_ADMIN)`. Reads (`GET`) also accept the `users.read` permission (held by `MARKAZI_TEAM`).
- Passwords: required (min 8 chars) on create; optional on update — omit/leave blank to keep the current password. Never returned in any response.
- Deleting a user is a real (hard) delete, but guarded: a user cannot delete or deactivate their own account, and the last active `SUPER_ADMIN` cannot be deleted or deactivated (to prevent lockout).
- `checkRole`'s permission-denied branch was corrected from `400 validationError` (with a raw string as the `errors` field) to `403 unauthorized` (with a proper `errors` array) — the intent was already 403-style "access denied," this just fixes the response shape to match `responseHandler`'s own contract. No other auth behavior changed.

### Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/users` | SUPER_ADMIN | Create a user |
| `GET` | `/api/v1/users` | `users.read` | List users — supports `page`, `limit`, `search` (name/email), `role`, `status` (`active`\|`inactive`), `sortBy`, `sortOrder` |
| `GET` | `/api/v1/users/:id` | `users.read` | Get a single user |
| `PATCH` | `/api/v1/users/:id` | SUPER_ADMIN | Update name/email/role/password (all optional; partial update) |
| `PATCH` | `/api/v1/users/:id/status` | SUPER_ADMIN | `{ isActive: boolean }` — activate/deactivate |
| `DELETE` | `/api/v1/users/:id` | SUPER_ADMIN | Delete a user |
| `GET` | `/api/v1/users/:id/cities` | `users.read` | A Masool's assigned Cities |
| `PUT` | `/api/v1/users/:id/cities` | SUPER_ADMIN | Assign a City to a Masool — `{ city }`; rejects non-Masool users and duplicates |
| `DELETE` | `/api/v1/users/:id/cities/:cityId` | SUPER_ADMIN | Remove a City from a Masool |

### View-only roles: Markazi Team & Masool

| Role | Sees | Can change |
| --- | --- | --- |
| `MARKAZI_TEAM` | Everything, in every City — all data, dashboards, reports, exports, and user accounts | Nothing |
| `MASOOL` | Everything inside the City (or Cities) they're assigned to — all of its Parks, Groups, Classes, Atfal, attendance, activities, analytics, reports and exports | Nothing |

- Both hold only `*.read` permissions (`src/utils/permissions.js`), so every write route returns `403`.
- Scope (`src/utils/scope.js`): `MARKAZI_TEAM` gets the unrestricted scope; `MASOOL` gets the Parks of their assigned Cities, resolved per request from `CityMasoolAssignment` (`src/models/cityMasoolAssignment.js`) — a Park added to their City later is covered immediately.
- City reads are now scoped too (`getAccessibleCityIds` / `canAccessCity`), so a Masool only sees their own Cities in `/cities`.
- Changing a user's role away from `MASOOL`, or deleting them, removes their city assignments.

## Phase 3: Cities & Parks

- Hierarchy: a `City` (`src/models/city.js`) has many `Park`s (`src/models/park.js`); each Park references exactly one City via `city: ObjectId` (`ref: "City"`).
- Only `SUPER_ADMIN` can manage or even view Cities/Parks — same `authenticate` + `checkRole(ROLES.SUPER_ADMIN)` guard as `/users`.
- City names are unique (case-insensitive check + a DB-level unique index as a race-condition safety net, mirroring how `/users` handles duplicate emails). Park names only need to be unique **within their own city** (`{ city, name }` compound unique index) — two different cities can each have a "Central Park".
- City list/detail responses include computed `parksCount` and `activeParksCount` (via a `Park.aggregate` grouped by city — see `attachParkCounts` in `src/controller/cities.js`), so the frontend never has to make a second request just to show a count.
- Park list/detail responses have `city` populated to `{ _id, name, isActive }` (not just an id).
- Deleting a City is blocked while it still has any Parks (`DELETE /cities/:id` → 400 with a clear message) — remove/reassign its parks first. This is the same "guard the hard delete with a business rule" pattern `/users` uses for the last Super Admin. (Phase 4 added the same guard to deleting a Park once Parks could have Groups — see below.)
- Activating/deactivating a City does **not** cascade to its Parks — each entity's `isActive` is independent, same as `/users`.
- `src/utils/text.js` — `escapeRegex`, extracted from `/users`' controller (was a private local function there) so Cities/Parks could reuse it for case-insensitive search/duplicate checks without duplicating the regex-escaping logic three times.

### Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/cities` | SUPER_ADMIN | Create a city — `{ name, isActive? }` |
| `GET` | `/api/v1/cities` | SUPER_ADMIN | List cities — `page`, `limit`, `search` (name), `status` (`active`\|`inactive`), `sortBy` (`name`\|`createdAt`\|`updatedAt`), `sortOrder` |
| `GET` | `/api/v1/cities/:id` | SUPER_ADMIN | Get a single city (with park counts) |
| `PATCH` | `/api/v1/cities/:id` | SUPER_ADMIN | Update `{ name }` |
| `PATCH` | `/api/v1/cities/:id/status` | SUPER_ADMIN | `{ isActive: boolean }` — activate/deactivate |
| `DELETE` | `/api/v1/cities/:id` | SUPER_ADMIN | Delete a city — blocked if it still has parks |
| `POST` | `/api/v1/parks` | SUPER_ADMIN | Create a park — `{ name, city, isActive? }` |
| `GET` | `/api/v1/parks` | SUPER_ADMIN | List parks — `page`, `limit`, `search` (name), `status`, `city` (filter to one city's parks), `sortBy`, `sortOrder` |
| `GET` | `/api/v1/parks/:id` | SUPER_ADMIN | Get a single park (with populated city) |
| `PATCH` | `/api/v1/parks/:id` | SUPER_ADMIN | Update `{ name?, city? }` — reassigning `city` is allowed |
| `PATCH` | `/api/v1/parks/:id/status` | SUPER_ADMIN | `{ isActive: boolean }` — activate/deactivate |
| `DELETE` | `/api/v1/parks/:id` | SUPER_ADMIN | Delete a park — blocked if it still has groups |

## Phase 4: Groups

- Hierarchy extends one level: `City → Park → Group`. `src/models/group.js` — a Group references exactly one Park via `park: ObjectId` (`ref: "Park"`), same convention as Park→City. Group names are unique **within their own park** (`{ park, name }` compound unique index).
- Same `authenticate` + `checkRole(ROLES.SUPER_ADMIN)` guard as `/cities` and `/parks`.
- Creating a Group validates the Park both **exists and is active** — `POST /groups` with an inactive park's id returns `400 "Cannot add a group to an inactive park."` (Cities/Parks had no such active-parent check; this is new in Phase 4 per the brief.) A Group's `park` is immutable after creation (no reassignment endpoint) since it's always created from within that park's own detail page.
- `parks.js` gained `groupsCount`/`activeGroupsCount` on every Park response (create/get/list/update/status), computed the same way `parksCount` is computed on City — a `Group.aggregate` grouped by park (`attachGroupCounts`). `DELETE /parks/:id` is now blocked while the park still has Groups, mirroring the City→Park delete guard.
- `Group.description` is optional (defaults to `""`), max 500 characters.

### Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/groups` | SUPER_ADMIN | Create a group — `{ name, park, description?, isActive? }`; rejected if the park doesn't exist or is inactive |
| `GET` | `/api/v1/groups` | SUPER_ADMIN | List groups — `page`, `limit`, `search` (name), `status`, `park` (filter to one park's groups), `sortBy`, `sortOrder` |
| `GET` | `/api/v1/groups/:id` | SUPER_ADMIN | Get a single group (with populated park) |
| `PATCH` | `/api/v1/groups/:id` | SUPER_ADMIN | Update `{ name?, description? }` — park is not reassignable |
| `PATCH` | `/api/v1/groups/:id/status` | SUPER_ADMIN | `{ isActive: boolean }` — activate/deactivate |
| `DELETE` | `/api/v1/groups/:id` | SUPER_ADMIN | Delete a group |

## Phase 5: Murabbi & Muawin Management

- Extends the hierarchy to `City → Park → Group → Murabbi (+ Muawin)`, but **without** a new user type: Murabbi/Muawin are ordinary `User` documents with `role: MURABBI`/`MUAWIN` (from `/users`, Phase 2). This phase only adds *assignment* records — no duplicate accounts, no separate auth.
- Two new "assignment event" collections instead of a foreign key directly on `Group`/`User`: `src/models/groupMurabbi.js` (`group`, `murabbi`, `isActive`, `assignedAt`, `removedAt`) and `src/models/murabbiMuawin.js` (`murabbi`, `muawin`, `group`, `isActive`, `assignedAt`, `removedAt`). Changing or removing an assignment never mutates a row in place — the old row is deactivated (`isActive: false`, `removedAt: Date`) and a new one is inserted. This gives a free, queryable history/audit trail (every past Murabbi/Muawin a group ever had) without a separate audit-log table, satisfying the "keep it flexible for future audit logging" requirement without building unused features now.
- All logic lives in `src/controller/groupTeam.js`; `getGroupTeam(groupId)` (the shared read path) returns the group's current active Murabbi (or `null`) and their active Muawin list, and is merged into `GET /groups/:id`'s response so the frontend gets a group's full team in one request.
- Validation, in order, for every assign call: target exists → user exists → user has the correct role → user `isActive` → not a no-op duplicate. `assignMuawin` additionally requires an active Murabbi on the group first (`400 "Assign a Murabbi to this group before adding Muawin."`).
- A Murabbi may lead more than one Group at once (not restricted by the brief). A Muawin may only have **one active assignment globally** — assigning an already-assigned Muawin elsewhere automatically deactivates their prior assignment and creates the new one (`existingElsewhere` in `assignMuawin`), so "assign" doubles as "reassign" without a separate endpoint; the response message reflects which happened (`"Muawin reassigned successfully."` vs `"Muawin assigned successfully."`).
- Replacing or removing a group's Murabbi **cascades**: their `MurabbiMuawin` rows for that group are deactivated at the same time as the `GroupMurabbi` row (`MurabbiMuawin.updateMany({ group, murabbi, isActive: true }, { isActive: false, removedAt })` in both `assignMurabbi` and `removeMurabbi`). Without this, a stale "active" Muawin assignment would resurface if the same Murabbi were ever reassigned back to that group — found and fixed during Phase 5 browser testing.
- Same `authenticate` + `checkRole(ROLES.SUPER_ADMIN)` guard as `/cities`, `/parks`, `/groups`.

### Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `PUT` | `/api/v1/groups/:groupId/murabbi` | SUPER_ADMIN | Assign or replace the group's Murabbi — `{ userId }`; rejects wrong role, inactive user, or a no-op duplicate |
| `DELETE` | `/api/v1/groups/:groupId/murabbi` | SUPER_ADMIN | Remove the group's Murabbi (cascades: deactivates their Muawin assignments for this group) |
| `POST` | `/api/v1/groups/:groupId/muawin` | SUPER_ADMIN | Assign a Muawin to the group's current Murabbi — `{ userId }`; requires an active Murabbi first; moves the user if already assigned elsewhere |
| `DELETE` | `/api/v1/groups/:groupId/muawin/:userId` | SUPER_ADMIN | Remove one Muawin from the group |

## Phase 6: Atfal / Students Management

- Extends the hierarchy one level further: `City → Park → Group → Atfal`. Unlike Murabbi/Muawin, a Student is **not** a `User` — `src/models/student.js` is a standalone collection with its own fields (`name`, `fatherName`, `dateOfBirth`, `gender`, `contactNumber`, `address`, `group`, `isActive`), since students don't log in and have no role/auth concept. A Student references exactly one Group via `group: ObjectId` (`ref: "Group"`), the same convention as Group→Park.
- `src/utils/gender.js` — a `GENDER`/`GENDER_VALUES` enum (`MALE`/`FEMALE`), mirroring the shape of `utils/roles.js`.
- **Soft delete**: unlike City/Park/Group (which hard-delete), a Student carries `isDeleted`/`deletedAt` fields. `DELETE /students/:id` sets `isDeleted: true` (and `isActive: false`) instead of removing the document — students are very likely to be referenced by future Attendance/Classes phases, so a hard delete would orphan that history before it's even built. Every read path (`listStudents`, `getStudent`, and the duplicate/lookup queries inside `updateStudent`/`moveStudent`) filters `isDeleted: { $ne: true }`, so a soft-deleted student behaves as fully gone from the API's perspective.
- **Move vs. update are separate endpoints**: `PATCH /students/:id` updates the student's own fields (name, father's name, DOB, gender, contact, address) but never touches `group`; moving to a different group is `PATCH /students/:id/move` — `{ group }` — its own endpoint with its own validation (target group exists, is active, and isn't the student's current group). This mirrors how Park's city-reassignment and Group's fixed-park design were each a deliberate per-entity choice rather than a blanket rule; here, splitting move out lets the frontend offer a dedicated "Move to another group" action distinct from "Edit," matching the brief.
- Creating or moving a student validates the target Group both **exists and is active** (`400 "Cannot add a student to an inactive group."` / `"Cannot move a student to an inactive group."`), the same active-parent check Phase 4 introduced for Group→Park.
- **Duplicate handling**: student names aren't unique on their own (real people share names), so the duplicate check is a compound match — same `group` + case-insensitive `name` + case-insensitive `fatherName` + exact `dateOfBirth` — meant to catch accidental double-entry, not to forbid two different children who happen to share a name. Checked on create, on update (only when one of those three fields actually changes), and on move (against the destination group).
- `dateOfBirth` is validated server-side to be a real, parseable date that is not in the future; there's no minimum-age floor since that's a product policy question outside this phase's scope.
- Same `authenticate` + `checkRole(ROLES.SUPER_ADMIN)` guard as `/cities`, `/parks`, `/groups`.

### Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/students` | SUPER_ADMIN | Create a student — `{ name, fatherName, dateOfBirth, gender, contactNumber, address?, group, isActive? }`; rejected if the group doesn't exist, is inactive, or a duplicate is found |
| `GET` | `/api/v1/students` | SUPER_ADMIN | List students — `page`, `limit`, `search` (name or father's name), `status`, `group` (filter to one group), `gender`, `sortBy`, `sortOrder` |
| `GET` | `/api/v1/students/:id` | SUPER_ADMIN | Get a single student (with populated group → park → city) |
| `PATCH` | `/api/v1/students/:id` | SUPER_ADMIN | Update the student's own fields; group is not reassignable here |
| `PATCH` | `/api/v1/students/:id/status` | SUPER_ADMIN | `{ isActive: boolean }` — activate/deactivate |
| `PATCH` | `/api/v1/students/:id/move` | SUPER_ADMIN | Move the student to another group — `{ group }`; rejects a missing/inactive/unchanged target |
| `DELETE` | `/api/v1/students/:id` | SUPER_ADMIN | Soft-delete a student (`isDeleted: true`) |

## Phase 7: Class Management

- Extends the hierarchy: `City → Park → { Groups, Classes }`, with `Class → Class Dates` below that. `src/models/class.js` is the recurring Class **definition** (`name`, `park`, `startTime`, `endTime`, `description`, `isActive`); `src/models/classDate.js` is a separate collection of its actual scheduled occurrences (`class`, `date`), one row per session. Attendance is explicitly **not** built in this phase.
- **A Class belongs to a Park, not a Group** (see the second revision note below) — one Park can have many Groups and, independently, many Classes; every Group in that Park shares the same Classes. This is *not* a join table or a per-Group copy: `Class.park` is a single direct reference, so "shared by all Groups in the Park" falls out naturally rather than being modeled as a relationship of its own. Future Attendance will resolve "which Atfal are eligible for this Class session" by taking the Class's Park, finding all Groups in that Park, and collecting their Atfal — never by a Class-to-Group link.
- **Revision history** (two corrections applied in sequence during this phase, both already reflected in the model/controller as shown):
  1. An earlier version gave Class a `scheduleType` enum (`SATURDAY_SUNDAY` / `SUNDAY_ONLY`) and a free-text `location` field. Both were removed — Attendance needs real calendar dates, not an inferred weekly pattern, and location must never be freely editable. `src/utils/schedule.js` was deleted; `src/utils/time.js` keeps just the `TIME_FORMAT_REGEX` that survived.
  2. Class then referenced `group` (an individual Group), which was **wrong** — it made the same recurring class need to be recreated once per Group and gave every Group in a Park its own disconnected copy. `Class.group` was replaced with `Class.park`. `src/scripts/migrateClassesGroupToPark.js` (run once via `npm run migrate:classes-park`) converts any existing Group-owned Class to Park ownership by looking up `group.park`, using raw collection access so it works regardless of which shape the Mongoose model currently expects; it is idempotent (only touches documents with `group` set and no `park` yet) and never creates a new Class document, so re-running it is safe and no data is duplicated.
- **Location is derived, never stored.** There is no `location` field on Class at all — `GET`/`LIST` responses populate `park → city` directly (one level shallower than the old `group → park → city` chain), and the frontend reads the Park's name. A `location` key in the payload is silently ignored.
- **Class and its dates are kept as separate collections on purpose** (per explicit instruction), rather than storing an array of dates on Class or duplicating the Class per date. `ClassDate` has a compound unique index on `{class, date}`, so the same calendar date can't be scheduled twice for one Class; adding N dates never creates additional Class documents. This is also the shape future Attendance will key off: `Park's Class + one ClassDate → all Atfal in the Park's Groups → present/absent/leave`.
- `src/controller/classDates.js` mirrors the `groupTeam.js` pattern — a shared `getClassDates(classId)` helper (sorted ascending) that both `GET /classes/:id` and the dates endpoints reuse, plus `addClassDate`/`removeClassDate` handlers. A date is validated as a real parseable date (no "must be in the future" restriction — past dates are valid and expected).
- `startTime`/`endTime` are still stored as plain `"HH:mm"` strings — a Class only has a time-of-day, not a date of its own; each ClassDate supplies the date, the time always comes from the Class.
- Creating a Class validates the target Park both **exists and is active**, the same active-parent check used elsewhere. The Park reference is immutable after creation.
- **Duplicate handling**: a case-insensitive `{park, name}` uniqueness check on Class (was `{group, name}` before the correction), plus `{class, date}` uniqueness on ClassDate.
- **Soft delete**: Class still soft-deletes (`isDeleted`/`deletedAt`/`isActive:false`) so future Attendance can keep referencing a Class by id even after it's retired. ClassDate rows are hard-deleted on "Remove date" — there's no Attendance yet to orphan.
- `listClasses`/`getClass` attach a `datesCount` (a single grouped aggregate query for lists, the real `dates.length` for a single class).
- `listClasses` supports `park` and `city` filters, most-specific-wins — no `group` filter exists any more, since Class has no Group relationship.
- Same `authenticate` + `checkRole(ROLES.SUPER_ADMIN)` guard as `/cities`, `/parks`, `/groups`, `/students`, extended to the dates endpoints.

### Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/classes` | SUPER_ADMIN | Create a class — `{ name, park, startTime, endTime, description?, isActive? }`; rejected if the park doesn't exist, is inactive, the time range is invalid, or a duplicate is found |
| `GET` | `/api/v1/classes` | SUPER_ADMIN | List classes (with `datesCount`) — `page`, `limit`, `search` (name), `status`, `park` \| `city` (most-specific wins), `sortBy`, `sortOrder` |
| `GET` | `/api/v1/classes/:id` | SUPER_ADMIN | Get a single class (with populated park → city, plus its full `dates` array and `datesCount`) |
| `PATCH` | `/api/v1/classes/:id` | SUPER_ADMIN | Update the class's own fields; park is not reassignable, location is not settable |
| `PATCH` | `/api/v1/classes/:id/status` | SUPER_ADMIN | `{ isActive: boolean }` — activate/deactivate |
| `DELETE` | `/api/v1/classes/:id` | SUPER_ADMIN | Soft-delete a class (`isDeleted: true`) |
| `POST` | `/api/v1/classes/:classId/dates` | SUPER_ADMIN | Add a scheduled date — `{ date }`; rejects an invalid date or a duplicate for this class |
| `DELETE` | `/api/v1/classes/:classId/dates/:dateId` | SUPER_ADMIN | Remove one scheduled date |

## Phase 8: Attendance Management

- Attendance is keyed off a **Class Session** — one specific `ClassDate` belonging to one `Class` — never off the Class itself. `src/models/attendance.js` stores one document per `(classDate, student)` pair: `class`, `classDate`, `student`, `group` (a denormalized snapshot, see below), `status` (`PRESENT`/`ABSENT`/`LEAVE`, from `src/utils/attendance.js`), optional `remarks`, timestamps. A compound unique index on `{classDate, student}` makes duplicate attendance for the same student in the same session impossible at the database level, not just the application level.
- **Eligibility is computed fresh on every request, never stored as an assignment.** `getEligibleStudents(parkId)` (exported from `src/controller/attendance.js` for reuse) walks `Class → Park → active Groups in that Park → active, non-deleted Students in those Groups`. There is no Class-to-Student or Class-to-Group link anywhere — this is the same "derive, don't store" principle Phase 7 used for Class location. A student who moves Groups within the same Park is picked up under their new Group the next time eligibility is computed; a student from a different Park can never appear, because the query starts from the Class's own Park and never looks outside it.
- **Denormalized `group` snapshot on each Attendance record**: while eligibility is always computed live from current Group membership, the Group a student belonged to *at the moment attendance was recorded* is copied onto the Attendance row itself. This means a later Group move never rewrites the historical record of a past session — the live eligibility list and the historical attendance log are deliberately allowed to diverge after the fact.
- **Save and edit share one endpoint.** `POST /attendance/sessions/:classDateId` takes `{ records: [{ student, status, remarks? }] }` and upserts each one via `Attendance.findOneAndUpdate({classDate, student}, {$set:...}, {upsert:true})` — there's no separate "create" vs "update" attendance API. Every record's `student` must be in the *current* eligible set for that session or the whole request is rejected (`400`); duplicate student ids within the same request are also rejected before anything is written.
- **Inactive Class business rule** (left to my judgment by the brief): `saveAttendance` refuses to record new/changed attendance for a session whose Class is inactive or soft-deleted (`400 "Cannot record attendance for an inactive class."`), but `GET` on an already-taken session still works — deactivating a Class freezes its attendance history rather than hiding it.
- `getSession(classDateId)` returns the full picture for one session in one call: the Class/Park/City context, every eligible student with their current status (`null` if unmarked) and Group, and a `summary` block (`totalEligible`, `present`, `absent`, `leave`, `marked`, `unmarked`, `percentage` — present ÷ total eligible, rounded to one decimal). `saveAttendance` ends by mutating `req.params.classDateId` and calling `exports.getSession(req, res)` directly, so the response after a save is built by the exact same code path as a plain fetch, instead of a second copy of the same aggregation.
- `getClassSessions(classId)` returns one summary row per `ClassDate` on that Class (date, `isTaken`, and the same `present`/`absent`/`leave`/`percentage` shape) — this is the attendance history list; each row's own `classDateId` is what the frontend uses to drill into `getSession`.
- SUPER_ADMIN only, same `authenticate` + `checkRole` guard as every other resource in this phase set — Park Admin/Murabbi/Muawin attendance permissions are explicitly out of scope for this phase.

### Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/attendance/classes/:classId/sessions` | SUPER_ADMIN | List every scheduled ClassDate for a Class as an attendance-history row (`isTaken`, present/absent/leave counts, percentage) |
| `GET` | `/api/v1/attendance/sessions/:classDateId` | SUPER_ADMIN | Get one session — Class/Park/City context, every eligible student with current status/Group, and the summary block |
| `POST` | `/api/v1/attendance/sessions/:classDateId` | SUPER_ADMIN | Save/update attendance for a session — `{ records: [{ student, status, remarks? }] }`; upserts each record, rejects ineligible students, duplicate student ids, invalid status, or an inactive Class; returns the same shape as `GET` |
