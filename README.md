# KPiX v2 — UI/UX Designer Monthly KPI Tracker & Dashboard

Aplikasi web pelacakan, kalkulasi **6 Aspek KPI Berbobot**, **Fair Priority Delay Engine (P1–P5)**, rubrik kualitas adaptif (*UI Design* vs *UX Research*), **Multi-Link Task (> 2 tautan)**, **UX Anti-Tertukar Bulan**, dan **Ekspor Excel 6-Sheet Berformula Dinamis (`.xlsx`)**.

## Tech Stack
- **Framework:** Next.js 15 (App Router) + TypeScript Strict + Tailwind CSS
- **Database & Auth:** Supabase PostgreSQL + `@supabase/ssr` (Invite-Only PKCE Auth + Row Level Security)
- **Deployment:** Cloudflare Workers (`@opennextjs/cloudflare` + `wrangler.jsonc`)
- **Excel Engine:** Client-side dynamic import `exceljs` + `file-saver`

## Fitur Utama
- **100% Paritas 6 Aspek KPI Berbobot (Total 100%):** Task & Kualitas (`35%`), Design System (`20%`), Usability & Validasi Bisnis (`15%`), SOP & Handoff (`15%`), Peningkatan Wawasan (`10%`), Absensi (`5%`).
- **Dark Mode (Default) + Light Mode** dengan palet 6 aspek harmonis.
- **Right Inspector Panel** di halaman `/tasks` dan `/team` (drill-down performa anggota & ekspor Excel per user).
- **Multi-User Invite-Only RBAC (`admin`, `lead`, `member`):** Manajemen undangan & akun di `/team/users` melalui `/api/admin/users`.
- **UX Anti-Tertukar Bulan:** Global Month Switcher (`?month=YYYY-MM`), Archive Mode Banner, Smart Date Default, Cross-Month Amber Warning + explicit override, dan No Silent Jump Toast.

## Setup Lokal
```bash
npm install
cp .env.example .env.local
npm run dev
```
> Tanpa `.env.local`, aplikasi berjalan otomatis dalam **Local Preview Mode** agar seluruh fitur dapat langsung diuji.

## Setup Supabase Cloud
1. Isi `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, dan `SUPABASE_SERVICE_ROLE_KEY` di `.env.local` (atau Cloudflare Worker Secrets).
2. Jalankan `supabase/schema.sql` diikuti `supabase/seed.sql` di Supabase SQL Editor.
3. Nonaktifkan **Allow new users to sign up** di Supabase Auth Dashboard (Invite-Only) dan daftarkan Redirect URL `https://<domain>/auth/callback`.

## Deploy ke Cloudflare Workers
```bash
npm run cf:build
npm run cf:deploy
```
