# Spec: Icons, Privacy, School Approval, Loading States, Bulk Import, Staff Onboarding

**Status:** Draft for review
**Date:** 2026-11-29
**Source:** Interview with product owner (this document records the decisions made)

---

## 0. Summary of decisions

| # | Feature | Decision |
|---|---|---|
| 1 | Icons | Replace **emojis only** with Font Awesome. lucide-react stays. Paw emoji logo → real logo extracted from the company profile PDF. |
| 2 | Privacy policy | POPIA-only policy at public `/privacy`. Linked from landing footer **and** register form. Information Officer + email are placeholders. |
| 3 | School directory + approval | Search by name, EMIS, town/address, school code. **All** self-registered joiners are `pending` until a Principal/DP approves. Rejected accounts deleted after 5 days (pg_cron). |
| 4 | Loading | Page skeletons (`loading.tsx`) for every app route, button spinners, top route progress bar. No optimistic updates. |
| 5 | Learner CSV | Leadership only. Uploader picks **one class per file**. Preview → fix → import valid rows. Adds gender, parent name, parent email, home language (DB, form, table, export). |
| 6 | Add staff | Replaces the Invite dialog. Principal + DP only. Manual (full profile) + CSV. Email with 7-day "create password" link → profile review → dashboard. |

---

## 1. Replace emojis with Font Awesome

### Inventory

| File | Emoji | Replacement |
|---|---|---|
| `src/app/page.tsx:126, 269, 399` | 🐾 | Logo image |
| `src/app/(auth)/layout.tsx:9` | 🐾 | Logo image |
| `src/components/layout/sidebar.tsx:73` | 🐾 | Logo image |
| `src/components/layout/app-shell.tsx:32` | 🐾 | Logo image |
| `src/components/onboarding/onboarding-form.tsx:91` | 🐾 | Logo image |
| `src/app/page.tsx:235` | 🎯 | `faBullseye` |
| `src/app/page.tsx:245` | 🌍 | `faEarthAfrica` |
| `src/components/dashboard/leadership-dashboard-section.tsx:80` | ✓ | `faCheck` |

### Implementation
- Add `@fortawesome/fontawesome-svg-core`, `@fortawesome/free-solid-svg-icons`, `@fortawesome/react-fontawesome`.
- Import `@fortawesome/fontawesome-svg-core/styles.css` in the root layout and set `config.autoAddCss = false` (prevents icon flash with SSR).
- Logo: extract from `Innobuntu - Teacher's PET.pdf` (page 1, 1000×1000 image with alpha mask) into:
  - `public/logo.png`: full paw + "Teacher's PET" wordmark (landing nav/footer, auth layout).
  - `public/logo-mark.png`: paw-only crop for small spots (sidebar, app shell, favicon/app icon).
- Render with `next/image`; drop the orange circle wrappers where the logo already carries the colour.

---

## 2. Privacy policy

- **Route:** `src/app/privacy/page.tsx`, public. Add `/privacy` to the public list in `src/proxy.ts` and to `sitemap.ts`.
- **Links:** landing footer (`src/app/page.tsx` footer) and register form: "By creating an account you agree to our [Privacy Policy]" under the submit button on the final step (link opens in a new tab).
- **Framework:** POPIA (Protection of Personal Information Act 4 of 2013).
- **Responsible party:** Innobuntu Group · www.innobuntu.co.za · 065 840 4432.
- **Placeholders to fill before launch:** `[INFORMATION OFFICER NAME]`, `privacy@innobuntu.co.za`, company registration number, physical address.

### Sections to draft
1. Who we are / responsible party
2. Roles: schools are the responsible party for learner data; Innobuntu acts as **operator** for schools and as responsible party for staff account data
3. Information we collect: staff (name, surname, email, phone, SA ID, role); learners (name, surname, SA ID, DOB, gender, home language, class, attendance); parents/guardians (name, phone, email); usage/analytics (Vercel Analytics)
4. **Children's personal information** (POPIA s34–35): processed only on behalf of the school, which holds the lawful basis / competent-person consent
5. Purpose and lawful basis for processing
6. Sharing and operators: Supabase (hosting, EU, eu-central-1), Vercel (hosting/analytics), Resend (email)
7. Cross-border transfers (s72): data hosted in the EU
8. Security safeguards (s19): RLS, encryption in transit, role-based access
9. Retention (including: rejected sign-ups deleted after 5 days)
10. Data subject rights: access, correction, deletion, objection; how to make a request
11. Cookies (auth session cookies only + analytics)
12. Complaints: Information Regulator (South Africa) contact details
13. Changes to this policy + effective date

---

## 3. School directory search + approval

### 3.1 Register step 3, "Join a school"
Two modes on the join tab:
- **Enter school code** (existing input).
- **Search school directory**: a type-ahead (debounced 300 ms, min 2 chars) matching **name, EMIS number, address/town, or exact school code**. Results show name, town and EMIS, never the join code. Selecting a result picks the school.

Directory reads go through a `SECURITY DEFINER` RPC `search_schools(q text)` that returns only `id, name, address, emis_number` (limit 10), because the `schools` RLS currently only allows members to read their own school.

### 3.2 Membership status
New column on `profiles`:
```sql
membership_status TEXT NOT NULL DEFAULT 'approved'
  CHECK (membership_status IN ('pending','approved','rejected'))
rejected_at      TIMESTAMPTZ
rejection_reason TEXT
approved_by      UUID REFERENCES profiles(id)
```
- **Self-registered joiners** (code **or** directory, any role) → `pending`.
- **School creators** → `approved` (they become principal of the new school).
- **Staff added by an admin** (§6) → `approved`.
- Existing rows backfill to `approved`.

**Security (critical):** `get_my_school_id()` must return `NULL` unless `membership_status = 'approved'`. Otherwise every RLS policy gives pending users full school data. Pending users still read their own `profiles` row via the existing self policy.

### 3.3 Pending user experience
- `(app)/layout.tsx` checks status. A `pending` user can open **only `/profile`**. Every other route redirects to `/profile`, which shows a banner: "Pending approval: your request to join **{School}** is awaiting approval by the Principal or Deputy Principal." The sidebar hides all school nav items.
- Banner actions: **Cancel request / choose a different school**.
- A `rejected` user sees: "Your request to join {School} was declined." plus the reason if one was given, and "This account will be deleted on {rejected_at + 5 days}." They can choose a different school, which resets them to `pending` and clears `rejected_at`.

### 3.4 Approvers
- **Principal + DP** only (new helper `is_school_admin()`, i.e. role in `principal, dp`).
- Staff page: a **"Pending approval"** section at the top with a count badge, listing name, email, role requested, ID and date. Actions: **Approve** / **Reject** (optional reason).
- Sidebar Staff link shows a count badge when requests are pending.

### 3.5 Notifications
| Event | In-app | Email |
|---|---|---|
| New join request | Bell notification to every Principal/DP of the school | Email to every Principal/DP |
| Approved | n/a | Email to teacher: "You've been approved. Sign in" |
| Rejected | n/a | Email to teacher with reason + deletion date |

Email provider: **Resend** (`RESEND_API_KEY`, verified domain, sender e.g. `Teacher's PET <no-reply@innobuntu.co.za>`). Shared helper in `src/lib/email.ts`.

### 3.6 Cleanup
pg_cron job, nightly 02:00 SAST: delete `auth.users` where the profile is `rejected` and `rejected_at < now() - interval '5 days'` (the profile cascades).

---

## 4. Loading spinners, skeletons, smoothness

- **Skeleton primitive:** `src/components/ui/skeleton.tsx` (shadcn).
- **`loading.tsx` for every `(app)` route**, shaped like the page:
  - dashboard: stat cards + list blocks
  - learners, staff, classes, black-book list, lesson-plans list: filter bar + table rows
  - attendance: class picker + register rows
  - timetable: grid
  - lesson-plans/[id], black-book/[id], `new`: form skeleton
  - profile, announcements: form/card skeletons
- **Spinner:** `src/components/ui/spinner.tsx` (FA `faSpinner` with spin, or a CSS ring). `Button` gets a `loading` prop: shows the spinner, disables the button, keeps its width. Replace every `saving ? 'Saving…' : 'Save'` pattern.
- **Top progress bar:** thin bar in brand colour during route transitions (client component in the app layout, driven by navigation start/end).
- Auth forms (login/register/onboarding) use the same button spinners.

---

## 5. Learner CSV upload

### Schema additions (`learners`)
```sql
gender         TEXT CHECK (gender IN ('male','female','other'))
parent_name    TEXT
parent_email   TEXT
home_language  TEXT
```
Added to: the manual Add/Edit Learner dialog, the learners table (shows gender + parent name), and the CSV export route.

### Flow (leadership only: principal, dp, dh)
1. Learners page → **Import CSV** button → dialog.
2. **Pick a class** (one class per file). **Download template** link.
3. Upload `.csv` (max 1,000 rows, max 1 MB). Parsed in the browser (`papaparse`).
4. **Preview table** with per-row status: valid / error with message. Errors:
   - missing name or surname
   - `id_number` not 13 digits / fails SA ID checksum
   - bad `date_of_birth` (not YYYY-MM-DD, or in the future)
   - invalid `gender`, invalid `parent_email`
   - duplicate `id_number` within the file or already in the school
5. Inline fix: the user can edit a cell in the preview, or remove the row.
6. **Import N valid rows** → server action re-validates everything and inserts in one batch → summary ("142 imported, 3 skipped").
7. Blank DOB + valid SA ID → DOB derived from the ID (reuse `dobFromSAId`).

### Template columns
`name*, surname*, id_number, date_of_birth, gender, home_language, parent_name, parent_contact, parent_email`
Headers are case-insensitive and trimmed; unknown columns are ignored.

---

## 6. Admin adds staff (manual + CSV)

Replaces `InviteDialog` / `inviteStaffMember`. **Principal + DP only.** Any role can be added.

### 6.1 Manual add, "Add staff member" dialog
Fields: **name\*, surname\*, email\*, role\*** (default Teacher), phone, SA ID number (13 digits + checksum).

### 6.2 CSV upload
Columns: `name*, surname*, email*, role, phone, id_number`. `role` is optional (default `teacher`) and accepts `teacher, dh, dp, principal` (case-insensitive). Same preview → fix → import flow as §5.

Email checks in the preview:
| Case | Behaviour |
|---|---|
| New email | Valid, will be invited |
| Already invited to this school, not yet accepted | Shown as "Already invited", with a **Re-send invite** option for that row |
| Belongs to an active account (any school) | Error, row cannot be imported |
| Duplicate within the file | Error |

### 6.3 Invite + create password
Supabase's own invite links expire with the project-wide OTP expiry (max 24 h), which cannot meet the **7-day** requirement. So:
1. The server action creates the auth user (`admin.createUser`, `email_confirm: false`, no password) and a profile prefilled with the admin's data, `membership_status = 'approved'`, `onboarding_complete = false`.
2. Generate a random token, store its **hash** in `staff_invitations` (`token_hash`, `expires_at = now() + 7 days`, `accepted_at`).
3. Send a Resend email: "{Principal} added you to {School} on Teacher's PET. Create your password." → `/set-password?token=…`
4. `/set-password` (public route): validates the token → password + confirm (min 8 chars) → server sets the password, confirms the email, marks the invitation accepted, signs the user in.
5. → **Profile review** (prefilled onboarding form, editable) → **Dashboard**.
6. Expired or used link: a clear message, "Ask your school admin to re-send your invite".

### 6.4 Staff page
- Invitation list shows status: *Invited (expires in N days)*, *Expired*, *Accepted*.
- Actions: **Re-send** (new token, resets the 7 days), **Revoke** (deletes the unaccepted auth user + invitation).

---

## 7. New dependencies / config

| Item | Purpose |
|---|---|
| `@fortawesome/*` (3 packages) | Icons |
| `papaparse` | CSV parsing |
| `resend` | Transactional email |
| `RESEND_API_KEY` env var (Vercel + `.env.local.example`) | Email |
| Verified sending domain in Resend (innobuntu.co.za) | Deliverability |
| `pg_cron` extension on Supabase | Rejected-account cleanup |
| `supabase/migration-003-approval-import.sql` | All schema changes above |

## 8. Suggested build order
1. Emojis → FA + logo (small, independent)
2. Privacy page + links
3. Loading skeletons/spinners/progress bar (touches every page; do it before the new UI so new screens use it)
4. Migration 003 + Resend helper
5. Directory search + approval flow (+ RLS change, pg_cron)
6. Add staff (manual + CSV + set-password)
7. Learner CSV + new learner fields

## 9. Open items
- Information Officer name, privacy email, company reg number, physical address
- Resend account + domain verification (DNS on innobuntu.co.za)
- Confirm the pg_cron extension can be enabled on the Supabase plan

---

## 10. Implementation status (2026-11-29)

All seven steps are built. Nothing below is live until the migration runs.

### Deployment checklist (in this order)
1. Supabase → Database → Extensions: enable **pg_cron**.
2. Run `supabase/migration-003-approval-import.sql` in the SQL editor.
3. **Immediately** deploy the app. The new code reads `profiles.membership_status`; deploying before the
   migration sends every user to `/pending`, and running the migration long before deploying locks new
   school creators out (they default to `pending`).
4. Vercel env: `RESEND_API_KEY`, `EMAIL_FROM`; verify `innobuntu.co.za` in Resend. Without a key, emails
   are skipped and logged (the app keeps working).
5. Smoke test: register → join via directory → `/pending` → approve as principal; add staff → set password
   → review details → dashboard; import a staff CSV and a learner CSV from the templates.
6. Next morning: `SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 5;`

### Deviations from the plan above
- Pending users get a dedicated `/pending` page (status + profile form) instead of being gated per route.
- "Choose a different school" returns the user to the onboarding school step rather than an inline picker.
- Approval notifications are removed from approvers' bells once the request is decided.
- Supabase-invite-era invitations can be re-sent if the invitee never signed in.

### Still open
- Information Officer name in `/privacy` (TODO in `src/app/privacy/page.tsx`).
- Favicon still the default — needs a paw-only logo asset.
- Pre-existing lint errors (setState in effects) in attendance-sheet, class-dialog, learner-dialog, slot-dialog.
