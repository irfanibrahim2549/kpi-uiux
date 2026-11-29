# Product Requirements Document (PRD)
## KPiX v2 — UI/UX Designer Monthly KPI Tracker & Dashboard

> **Status Dokumen:** Final v1.4 (Seluruh Keputusan Produk & Arsitektur Dikunci — Siap Masuk **Tahap 2: Design & UI Brainstorming**)  
> **Target Infrastruktur:** Next.js App Router, Supabase (PostgreSQL + Auth SSR Invite-Only + Admin API + RLS), & Cloudflare Workers (`@opennextjs/cloudflare`)  
> **Prinsip Utama:** **100% Paritas Format & Aspek KPI** terhadap sistem KPiX eksisting, sistem **Multi-User Invite-Only** dengan **Bobot KPI & Master Project seragam se-tim**, **Multi-Link Task (> 2 tautan)**, serta **UX Anti-Tertukar Bulan**.

---

## 1. Ringkasan Eksekutif & Tujuan Produk

### 1.1 Latar Belakang
**KPiX** adalah sistem web pelacakan, kalkulasi, dan pelaporan Key Performance Indicator (KPI) bulanan yang dirancang khusus untuk **UI/UX Designer** dan **Product Designer**. Versi baru (v2) akan dibangun ulang secara menyeluruh dengan antarmuka (UI/UX) baru, penyimpanan cloud-first menggunakan **Supabase**, serta deployment modern di **Cloudflare**, dengan syarat mutlak bahwa **seluruh format penilaian, 6 aspek KPI berbobot, Fair Priority Delay Engine (P1–P5), rubrik kualitas adaptif, dan struktur ekspor Excel 6-sheet berformula dinamis dipertahankan 100% sama persis**.

### 1.2 Tujuan Utama
1. **Paritas KPI 100%**: Menjamin hasil kalkulasi skor per task, skor 6 aspek, skor overall, predikat performa, dan output laporan Excel identik secara metodologis dengan sistem eksisting.
2. **Cloud-First & Aman di Supabase**: Menjadikan Supabase PostgreSQL & Auth (dengan Row Level Security ketat) sebagai *single source of truth* yang terisolasi per akun pengguna.
3. **Cepat & Hemat di Cloudflare**: Menyajikan aplikasi melalui jaringan global edge Cloudflare dengan alur rilis `staging` dan `live` (production).
4. **Perbaikan Technical Debt**: Memperbaiki beberapa inkonsistensi dan bug yang ditemukan pada kode lama (lihat [Bagian 9](#9-temuan-audit-sistem-lama-wajib-diperbaiki-di-v2)) tanpa mengubah aturan bisnis KPI.
5. **Fondasi Siap Desain (Step 2)**: Menyediakan kontrak data, alur layar, dan inventaris komponen yang jelas agar proses eksplorasi UI/UX dan desain Figma pada tahap berikutnya berjalan mulus.

### 1.3 Target Pengguna, Persona & Role Akses (RBAC)
Sistem mendukung **multi-user** dengan 3 level hak akses (`account_role`) yang terpisah dari jabatan fungsional (`job_title`):

| Role Akses | Persona / Jabatan Contoh | Hak Akses & Kapabilitas Utama |
|---|---|---|
| **`admin`** | Head of Design / System Admin / Owner | Semua fitur KPI pribadi + **Manajemen User** (tambah/undang user baru, atur role akses, nonaktifkan akun) + **Team KPI View** (pantau & ekspor laporan KPI seluruh anggota tim) + konfigurasi standar bobot tim. |
| **`lead`** | Lead UI/UX Designer / Design Manager | Semua fitur KPI pribadi + **Team KPI View** (pantau performa, drill-down detail KPI, review aspek non-task, & ekspor Excel per anggota tim) + dapat mengundang anggota baru (opsional sesuai izin). |
| **`member`** | UI/UX Designer, Product Designer, UX Researcher | Mengelola KPI pribadi secara penuh (Tasks, Wawasan, Aspek Non-Task, Relasi Project, Riwayat KPI, dan Ekspor Excel bulanan milik sendiri). Data terisolasi ketat oleh RLS Supabase. |

---

## 2. Arsitektur Sistem & Tech Stack (Dikunci: Next.js + Supabase + Cloudflare)

### 2.1 Diagram Arsitektur (Next.js di Cloudflare Workers + Supabase)
```mermaid
flowchart LR
    User["Browser Pengguna (Desktop & Mobile)"]
    CF["Cloudflare Workers + Static Assets (@opennextjs/cloudflare)"]
    MW["Next.js Auth Middleware / Proxy (@supabase/ssr)"]
    SBAuth["Supabase Auth (Email/Password + PKCE Cookie Session)"]
    SBDB["Supabase PostgreSQL + RLS"]
    Excel["Client-Side Excel Engine (Dynamic Import ExcelJS + FileSaver)"]

    User -->|"HTTPS Request"| CF
    CF --> MW
    MW -->|"Verify / Refresh Session Cookie"| SBAuth
    CF -->|"SSR / Client Query (RLS Enforced)"| SBDB
    User -->|"Generate .xlsx 6-Sheet di Browser"| Excel
```

### 2.2 Spesifikasi Tech Stack Utama
| Lapisan | Teknologi | Catatan Implementasi |
|---|---|---|
| **Framework Web** | **Next.js (App Router)** + TypeScript (Strict) | Menggunakan React Server Components untuk shell & initial auth check, serta Client Components untuk interaksi dashboard, modal, dan kalkulasi live preview. |
| **Styling & UI** | **Tailwind CSS** + Icon Library (mis. Lucide) | Design tokens & komponen UI akan dirancang khusus di **Tahap 2 (Brainstorming UI)**. |
| **Deployment Cloudflare** | **Cloudflare Workers** via **`@opennextjs/cloudflare`** (`wrangler.jsonc`) | Metode resmi terbaru yang direkomendasikan Cloudflare untuk Next.js App Router (menggantikan `@cloudflare/next-on-pages` yang sudah deprecated). |
| **Database & Auth** | **Supabase** (`@supabase/ssr` + `@supabase/supabase-js`) | Cookie-based SSR Auth via Middleware/Proxy + PKCE `/auth/callback` route handler + Row Level Security (RLS) ketat di PostgreSQL. |
| **Ekspor Spreadsheet** | **`exceljs`** + **`file-saver`** *(Client-Side Dynamic Import)* | Di-load secara lazy (`await import(...)`) hanya di browser saat tombol Ekspor diklik agar tidak membebani ukuran bundle maupun limit CPU/memori Cloudflare Workers. |
| **Testing** | **Vitest** | Unit test wajib untuk seluruh fungsi kalkulasi di `kpiCalculator` (P1–P5 delay, rubrik UI/UX, Usability score, Wawasan cap, dan Overall score). |

---

## 3. Spesifikasi Inti KPI (100% Paritas Sistem Eksisting)

Seluruh perhitungan skor menggunakan pembulatan **1 angka di belakang koma**:
$$\text{round}_1(x) = \frac{\text{Math.round}(x \times 10)}{10}$$

### 3.1 Enam (6) Pilar / Aspek KPI Berbobot
Total bobot seluruh 6 aspek wajib bernilai **tepat 100%**.

| No | Nama Aspek KPI | Key | Bobot Default | Target Min Default | Mekanisme Perhitungan Skor (0–100) |
|---|---|---|---|---|---|
| 1 | **Task Performance & Design Quality** (*Task & Delivery*) | `task` | **35%** | **75.0** | Otomatis — Rata-rata tertimbang skor seluruh task pada bulan terkait (tertimbang multiplier P1–P5). |
| 2 | **Kelengkapan Design System** (*Kontribusi Non-Task / DS*) | `design_system` | **20%** | **75.0** | Manual — Input skor bulanan (0–100) + catatan + daftar link Figma UI Kit per Relasi Project. |
| 3 | **Usability & Validasi Bisnis** | `usability` | **15%** | **80.0** | Otomatis — Dihitung dari task yang `is_done = true` (95% Validasi Bisnis + 5% Usability Testing, tertimbang P1–P5). |
| 4 | **Ketaatan SOP & Handoff** (*Kualitas Desain & SOP*) | `sop` | **15%** | **80.0** | Manual — Input skor bulanan (0–100) + catatan standarisasi frame/layer/handoff. |
| 5 | **Peningkatan Wawasan & Learning** | `wawasan` | **10%** | **70.0** | Otomatis — Akumulasi poin seluruh log wawasan pada bulan terkait, dibatasi maksimal **100.0**. |
| 6 | **Absensi & Kehadiran** (*Disiplin & Ownership*) | `absensi` | **5%** | **90.0** | Manual — Input skor bulanan (0–100) + catatan kehadiran & disiplin sprint. |
| — | **SKOR OVERALL KPI** | `overall` | **100%** | **80.0** | Jumlah kontribusi tertimbang 6 pilar. |

#### Formula Skor Overall & Status Kelulusan
$$\text{Overall Score} = \text{round}_1\left(\sum_{i=1}^{6} \text{Score}_i \times \frac{\text{Weight}_i}{100}\right)$$

- **Status per Aspek**: `PASS` (*Memenuhi Target*) jika $\text{Score}_i \ge \text{MinScore}_i$, selain itu `FAIL` (*Di Bawah Target*).
- **Status Kelulusan Overall**: `is_passed = (overall_score >= min_overall_score)`.
- **Predikat Performa (`performance_grade`)**:
  - `overall_score >= 90` → `Exceeds Target (Sangat Baik)`
  - `overall_score >= min_overall_score` → `Achieved (Memenuhi Target)`
  - `overall_score >= 65` → `Under Target (Perlu Peningkatan)`
  - `overall_score < 65` → `Action Required (Perlu Perhatian Khusus)`

---

### 3.2 Pilar 1: Fair Priority Delay Engine (P1–P5) & Rubrik Kualitas Adaptif

#### A. Konfigurasi Prioritas (`PRIORITY_CONFIG`)
| Prioritas | Label | Bobot Multiplier | Tarif Penalti / Hari Terlambat | Contoh Dampak Terlambat 2 Hari |
|---|---|---|---|---|
| **P1** | Critical / High Impact | **5x** | **-10.0% / hari** | -20.0% nilai task |
| **P2** | High | **4x** | **-7.5% / hari** | -15.0% nilai task |
| **P3** | Medium | **3x** | **-5.0% / hari** | -10.0% nilai task |
| **P4** | Low | **2x** | **-3.0% / hari** | -6.0% nilai task |
| **P5** | Trivial / Minor | **1x** | **-1.5% / hari** | -3.0% nilai task |

#### B. Perhitungan Keterlambatan (`delay_days` & `delay_penalty_total`)
- Selisih hari kalender dihitung pada midnight (`00:00:00`), dibulatkan ke atas (`Math.ceil`), nilai minimum `0`.
- Jika `is_done === true` dan `completed_date` terisi:
  $$\text{delay\_days} = \max(0,\ \text{completed\_date} - \text{end\_date})$$
- Jika `is_done === false`:
  $$\text{delay\_days} = \max(0,\ \text{today} - \text{end\_date})$$
- Flag keterlambatan: `is_delayed = (delay_days > 0)`.
- Total penalti keterlambatan:
  $$\text{delay\_penalty\_total} = \min(100,\ \text{delay\_days} \times \text{penalty\_rate})$$

#### C. Rubrik Checklist Kualitas Desain Adaptif (Total = 100 Poin, Dapat Dikustomisasi)
| Kriteria Kualitas | Status / Field | Default **UI Design** | Default **UX Research** | Keterangan |
|---|---|---|---|---|
| **Link File Desain (Figma)** | Minimal 1 link bertipe `design` *(Wajib)* | **0 pt** (Keharusan) | **0 pt** (Keharusan) | Kanvas kerja desain Figma. Wajib minimal 1 link untuk menyimpan task (bisa tambah lebih dari 1, mis. Desktop & Mobile). |
| **Business Validation** | `business_validation` (bool) | **47.5 pt** | **57.5 pt** *(Utama)* | Tervalidasi dengan PM / Business Stakeholder. |
| **Negative Case Covered** | `negative_case` (bool) | **37.5 pt** | **27.5 pt** | Error state, empty state, form limit, layout edge case. |
| **Usability Testing (UT)** | `usability_testing` (bool) | **10.0 pt** | **10.0 pt** | Pengujian moderated/unmoderated dengan pengguna. |
| **Prototype Link (Figma)** | Minimal 1 link bertipe `prototype` *(Opsional)* | **5.0 pt** | **5.0 pt** | Terpenuhi (dihitung 1× = `+5 pt`) jika terdapat minimal 1 link bertipe `prototype` dengan URL valid. |
| **Link Pendukung Tambahan** | `research` / `prd` / `handoff` / `other` *(Opsional, unlimited)* | **0 pt** | **0 pt** | Mis. FigJam, Maze/UT Report, PRD Notion, Jira Ticket, Loom. Tidak mengubah rumus poin KPI. |
| **TOTAL MAKSIMAL** | — | **100.0 pt** | **100.0 pt** | Dapat diubah di Settings (step `0.5`, total wajib 100). |

#### D. Skor Akhir per Task & Agregasi Bulanan
- Jika `is_done === false`: `final_score = 0`.
- Jika `is_done === true`:
  $$\text{final\_score} = \max\left(0,\ \text{round}_1\left(\text{quality\_score} \times \frac{100 - \text{delay\_penalty\_total}}{100}\right)\right)$$
- `weighted_score = round_1(final_score * priority_multiplier)`
- **Skor Task Bulanan (`task_score`)**:
  $$\text{task\_score} = \text{round}_1\left(\frac{\sum_{t \in \text{all}} \text{weighted\_score}_t}{\sum_{t \in \text{all}} \text{priority\_multiplier}_t}\right)$$
  > [!IMPORTANT]
  > Penyebut ($\sum \text{priority\_multiplier}$) mencakup **seluruh task** pada bulan tersebut (termasuk yang masih *In Progress*), sehingga task yang belum selesai tetap memberi bobot penarik turun pada skor bulanan hingga diselesaikan.
- **Aturan Penentuan Bulan Evaluasi (`month`)**: Secara default otomatis mengikuti bulan dari `end_date` (fallback `start_date`) dalam format `YYYY-MM`, **namun di v2 dilengkapi peringatan lintas-bulan dan opsi kontrol periode eksplisit** agar user tidak pernah tertukar bulan saat menginput task lintas-tanggal (lihat [Bagian 4.3](#43-persyaratan-ux-kenyamanan--anti-tertukar-bulan-ux-guardrails)).

---

### 3.3 Pilar 3: Usability & Validasi Bisnis (Auto-Calculated)
- Sumber data: Seluruh task pada bulan tersebut dengan status `is_done === true`.
- Jika tidak ada task yang selesai (`doneTasks.length === 0`), maka `usability_score = 0`.
- Formula skor per task selesai:
  $$\text{task\_usability\_score} = (\text{business\_validation} ? 95 : 0) + (\text{usability\_testing} ? 5 : 0)$$
- Agregasi tertimbang berdasarkan `priority_multiplier` (P1=5 .. P5=1):
  $$\text{usability\_score} = \text{round}_1\left(\frac{\sum_{t \in \text{done}} \text{task\_usability\_score}_t \times \text{multiplier}_t}{\sum_{t \in \text{done}} \text{multiplier}_t}\right)$$
- Setiap task wajib mencatat **`pic_validation`** (Nama PM, Lead Designer, atau Stakeholder yang memvalidasi) dengan fitur autocomplete dari riwayat PIC sebelumnya.

---

### 3.4 Pilar 5: Peningkatan Wawasan & Learning
- Kategori aktivitas beserta poin default (user dapat menyesuaikan nilai pada rentang **5–50 poin** per aktivitas):
  1. `Sharing Session` — Default **40 pt**
  2. `Course/Workshop` — Default **35 pt**
  3. `Benchmark Analysis` — Default **30 pt**
  4. `Design Critique` — Default **25 pt**
  5. `Case Study/Article` — Default **20 pt**
- Formula skor bulanan:
  $$\text{wawasan\_total\_points} = \sum \text{points}_i$$
  $$\text{wawasan\_score} = \min\left(100,\ \text{round}_1(\text{wawasan\_total\_points})\right)$$
- **Aturan Penentuan Bulan Evaluasi (`month`)**: Otomatis diturunkan dari `activity_date.substring(0, 7)` (`YYYY-MM`).

---

### 3.5 Pilar 2, 4, 6: Aspek Non-Task (Evaluasi Bulanan)
Disimpan satu record per `(user_id, month)` dengan skala **0–100** per aspek:
1. **Kelengkapan Design System** (`design_system_score` & `design_system_notes`):
   - Dilengkapi daftar **Tautan Design System per Relasi Project** (`design_system_links`: JSON map `{ [project_name]: figma_url }`).
   - Otomatis menampilkan seluruh Master Project aktif, plus fitur tambah/hapus **Custom Project Link** secara ad-hoc.
2. **Disiplin, Absensi & Ownership** (`absensi_score` & `absensi_notes`):
   - Panduan skala: `0` (<80% hadir), `75` (90% hadir), `100` (100% tepat waktu & hadir).
3. **Kualitas Desain & Ketaatan SOP** (`sop_score` & `sop_notes`):
   - Panduan skala: `0` (sering di-reject), `70` (revisi minor), `100` (checklist handoff 100% lolos).
- **Ringkasan Quick Metric Non-Task (di Dashboard)**: $\text{avgNonTask} = \text{round}\left(\frac{\text{DS} + \text{SOP} + \text{Absensi}}{3}\right)$.

---

## 4. Peta Fitur & Persyaratan Fungsional per Halaman

### 4.1 Navigasi & Layout Global
- **Sidebar (Desktop) / Drawer (Mobile)**:
  - Brand identity + 7 menu utama personal: `Overview` (`/`), `Task & Kualitas` (`/tasks`, badge jumlah task bulan aktif), `Relasi Project` (`/projects`, badge jumlah project aktif), `Peningkatan Wawasan` (`/wawasan`, badge jumlah log bulan aktif), `Aspek Non-Task` (`/aspects`), `Riwayat KPI` (`/history`), `Bobot & Rumus` (`/settings`).
  - **Menu Tim *(khusus role `admin` & `lead`)*:** `Monitoring Tim` (`/team`) dan `Manajemen User` (`/team/users`).
  - **Widget Siklus Bulanan** (dinamis menghitung progres hari dalam bulan terpilih dan sisa hari menuju akhir bulan / finalisasi KPI).
  - **User Profile Menu**: Inisial/avatar, nama lengkap, role, dropdown ke Pengaturan Profil (`/settings`), Dasar Rumus KPI (`/methodology`), dan Keluar (Logout).
- **Top Header / Action Bar**:
  - Greeting dinamis berdasarkan jam lokal pengguna (`04:00–10:59` Selamat pagi, `11:00–14:59` Selamat siang, `15:00–18:29` Selamat sore, `18:30–03:59` Selamat malam) pada halaman Overview.
  - **Month Selector** (`< Bulan Tahun >`) yang tersinkronisasi via URL parameter `?month=YYYY-MM` atau global store lintas halaman, default ke bulan berjalan saat ini.
  - Tombol **Ekspor Excel (`.xlsx`)** yang tersedia di header untuk bulan yang sedang aktif.

### 4.2 Spesifikasi Detail Setiap Halaman

#### 1. Overview Dashboard (`/`)
- **Spotlight Section**:
  - **Overall KPI Card**: Radial progress gauge (0–100), badge status (`Belum ada data` / `Memenuhi target` / `Perlu evaluasi`), info target minimal, dan efek selebrasi halus (confetti) saat target tercapai.
  - **Enam Aspek Berbobot Card**: Daftar 6 baris aspek dengan color indicator, progress bar persentase skor, angka skor (1 desimal), bobot %, badge total `100% bobot`, dan formula footer.
  - **Fokus Bulan Ini Card**: Progress penyelesaian task (`done_tasks / total_tasks`), progress bar, periode bulan aktif, dan status fokus dinamis.
- **4 Quick Metric Cards**:
  1. `Task Selesai` (`done_tasks` & rasio `done dari total`)
  2. `Tepat Waktu` (`onTimePercentage%` & jumlah task terlambat)
  3. `Poin Wawasan` (`wawasan_total_points`)
  4. `Skor Non-Task` (rata-rata DS, SOP & Absensi)
- **Analytics & Activity Row**:
  - **Tren Performa 6 Bulan**: Grafik kurva area 6 bulan berakhir pada `currentMonth`, garis baseline putus-putus mengikuti `settings.min_overall_score`, titik highlight bulan aktif, label bulan + nilai.
  - **Aktivitas Terbaru**: Menampilkan hingga 3 task selesai terbaru + 2 log wawasan terbaru, tautan `Lihat semua` ke `/tasks`, dan indikator status pelacakan.
- **Task Performance Manager**:
  - Quick action buttons: `+ Tambah Task` (buka Modal), `Log Wawasan` (buka Modal), `Nilai Aspek Non-Task` (ke `/aspects`), `Selengkapnya` (ke `/tasks`).
  - **Tabel Task Interaktif**: Checkbox toggle Done instan, Badge Project & PIC Validasi, Judul + Notes, Tipe Project, Badge Prioritas P1–P5, Tautan Multi-Link (chip Design & Prototype + badge `+N link` dengan popover daftar lengkap clickable), Timeline + status Delay/Penalti real-time, 4 indikator dot checklist kualitas + total poin kualitas, Skor Akhir Task + multiplier, tombol Edit & Hapus.

#### 2. Task & Kualitas Desain (`/tasks`)
- 4 Metric Summary Cards: `Total Tasks`, `Selesai (Done)`, `Mengalami Delay`, `Skor Task Rata-rata (/ 100)`.
- Search & Filter Bar:
  - Pencarian real-time berdasarkan Judul Task, Relasi Project, atau PIC Validasi.
  - Filter Status: `Semua`, `Done`, `In Progress`, `Delayed`.
  - Filter Prioritas: `Semua`, `P1`, `P2`, `P3`, `P4`, `P5`.
  - Filter Tipe Project: `Semua`, `UI Design`, `UX Research`.
  - Filter Relasi Project: Dropdown semua master project.
- **Task Modal (Tambah / Edit Task)**:
  - **Header Period Banner**: Menampilkan badge periode KPI tujuan secara menonjol (mis. `Periode KPI: November 2026`).
  - **Bagian 1 — Project & Timeline**: Dropdown Relasi Project (menampilkan project `active` + tombol inline `+ Baru` untuk quick-add project), pilihan Tipe Project (`UI Design` / `UX Research`, otomatis mengikuti `default_type` project terpilih namun bisa di-override), Judul Task (wajib), pemilih Prioritas P1–P5 (menampilkan multiplier & tarif penalti), Start Date & End Date (wajib, dengan shortcut cepat & *cross-month warning* bila melampaui bulan yang sedang dibuka), **Pemilih / Indikator Periode KPI Eksplisit**, Checkbox `Tandai Selesai (Done)` + input `Completed Date` (default ke `end_date` saat dicentang), Catatan Opsional.
  - **Bagian 2 — Deliverables (Multi-Link > 2), Kualitas & Validasi**:
    - **Dynamic Multi-Link Repeater (Tak Terbatas / > 2 Link)**:
      - Baris default 1: Link bertipe `Design File (Figma)` — **wajib minimal 1** (`0 pt`).
      - Baris default 2: Link bertipe `Prototype (Figma)` — opsional (`+5 pt` jika minimal 1 link bertipe `prototype` terisi).
      - Tombol **`+ Tambah Tautan Lain`**: User bebas menambahkan link ke-3, ke-4, dst. dengan memilih kategori (`Design File`, `Prototype`, `Research / UT`, `PRD / Spec`, `Handoff / Jira`, `Lainnya`), label opsional (mis. *"Figma Mobile"*, *"Flow Checkout"*, *"Report Maze"*), dan URL.
      - Tiap baris tambahan dapat diedit, dibuka langsung (`open in new tab`), atau dihapus (selama minimal 1 link `Design File` tetap ada).
    - 3 Toggle Checklist Kualitas (Business Validation + badge `Usability 95%`, Usability Testing + badge `Usability 5%`, Negative Case).
    - Input **PIC Validasi** (wajib, dengan autocomplete + quick-select chips dari riwayat PIC di database).
    - **Live Preview Skor Task** (Skor Final `/ 100`, badge penalti delay / In Progress, dan Weighted Score).

#### 3. Relasi Project & Modul (`/projects` — Master Data Seragam Se-Tim)
- Katalog project/modul bersifat **bersama (shared team catalog)** agar penamaan project di seluruh laporan KPI anggota tim 100% seragam.
- 4 Metric Cards: `Total Master Project` (+ jumlah aktif), `Fokus UI Design`, `Fokus UX Research`, `Task Bulan Ini`.
- Search (nama & deskripsi), Filter Tipe (`Semua`, `UI Design`, `UX Research`), Filter Status (`Semua`, `Aktif`, `Arsip`).
- Grid kartu project: Badge Tipe, Badge Status (`Aktif` / `Arsip`), Nama Project, Deskripsi, jumlah task terhubung pada bulan berjalan.
- **Hak Akses**: Semua anggota (`member`, `lead`, `admin`) dapat melihat dan memilih project aktif di form Task & Design System Links; aksi **Tambah / Edit / Arsip / Hapus Project** (termasuk quick-add) dikelola oleh **`admin` & `lead`** agar master project tetap rapi tanpa duplikasi.
- **Project Modal** *(khusus `admin` & `lead`)*: Nama Project (wajib), Deskripsi (opsional), Tipe Dominan/Default (`UI Design` / `UX Research`), Status (`active` / `archived`).

#### 4. Peningkatan Wawasan (`/wawasan`)
- 3 Metric Cards: `Total Akumulasi Poin` (+ progress bar menuju 100 pt), `Skor Aspek Wawasan` (`/ 100`, bobot %, badge Pass/Fail terhadap target min), `Sesi Dicatat` (jumlah aktivitas bulan berjalan).
- Filter pill kategori (`Semua Kategori` + 5 kategori).
- Feed kartu log wawasan: Badge kategori, tanggal aktivitas, judul topik, badge `+poin`, kotak Key Takeaways, tautan dokumentasi/bukti, aksi Edit & Hapus.
- **Wawasan Modal**: Pilihan 5 kategori (memilih kategori saat tambah baru otomatis mengisi poin default), Topik/Judul (wajib), Tanggal (wajib, auto-derive bulan KPI), Key Takeaways (wajib), Link Bukti (opsional), Poin Diperoleh (5–50).

#### 5. Aspek Non-Task (`/aspects`)
- Form per bulan berisi 3 kartu evaluasi:
  1. **Kelengkapan Design System**: Slider & input angka 0–100, badge status kelulusan, daftar input URL Figma Design System untuk setiap Master Project aktif + tombol `+ Tambah Tautan Project Lain` (custom project), catatan pembuktian.
  2. **Disiplin, Absensi & Ownership**: Slider & input angka 0–100, badge status kelulusan, catatan kehadiran & partisipasi.
  3. **Kualitas Desain & Ketaatan SOP**: Slider & input angka 0–100, badge status kelulusan, catatan SOP & handoff.
- Feedback toast/banner sukses maupun error saat menyimpan ke Supabase.

#### 6. Riwayat & Arsip KPI (`/history`)
- Menampilkan daftar seluruh bulan yang memiliki catatan data (dari `monthly_tasks`, `monthly_wawasan_logs`, atau `monthly_aspect_evaluations`) ditambah bulan berjalan, diurutkan terbaru ke terlama.
- Tiap kartu bulan memuat: Nama bulan (`MMMM YYYY` + `YYYY-MM`), Skor Overall & Predikat Performa, tombol **Buka / Edit Bulan Ini** (mengarah ke `/?month=YYYY-MM`), tombol **Ekspor Excel** langsung untuk bulan tersebut, serta breakdown **seluruh 6 aspek KPI** (Task, Usability, SOP, Wawasan, Design System, Absensi).

#### 7. Bobot & Rumus / Pengaturan (`/settings`)
- **Profil & Keamanan Akun (Semua User)**: Edit `full_name`, `job_title`, dan ganti password (sinkron ke `public.profiles` & digunakan pada header serta laporan Excel).
- **Standar Bobot & Rubrik Tim *(Editable oleh `admin`/`lead`, Read-Only untuk `member`)*:**
  - **Konfigurasi Bobot 6 Aspek (%)**: Input bobot untuk ke-6 aspek dengan indikator validasi real-time `Total: X%` (wajib **tepat 100%** untuk bisa disimpan) + tombol Reset ke Default. Berlaku seragam untuk seluruh tim.
  - **Rubrik Kualitas Desain (100 Poin)**: Konfigurasi terpisah untuk `UI Design` dan `UX Research` (step `0.5`, masing-masing total wajib **tepat 100 pt**).
  - **Target Nilai Minimal (Passing Grade)**: 7 input angka (0–100) untuk Min Overall, Min Task, Min Usability, Min SOP/Kualitas, Min Wawasan, Min Design System, Min Absensi.
- **Status Koneksi Database**: Menampilkan indikator koneksi Supabase & akun aktif.

#### 8. Dasar Rumus & Metodologi (`/methodology`)
- Halaman edukasi & transparansi formula (tidak boleh hardcoded — membaca konfigurasi rubrik & bobot standar tim yang aktif):
  1. Tabel Penalti Keterlambatan Berkeadilan P1–P5 + rumus skor task.
  2. Perbandingan Rubrik Kualitas `UI Design` vs `UX Research`.
  3. Formula Skor Akhir Overall 6 Pilar.
  4. Dokumentasi Arsitektur Formula Dinamis File Excel 6-Sheet.

#### 9. Autentikasi — Invite-Only (`/login`, `/auth/set-password`, `/auth/callback`)
- **Tanpa Public Self-Register**: Halaman `/register` publik ditiadakan dan opsi *Allow new users to sign up* di Supabase Auth dinonaktifkan agar sistem 100% **Invite-Only** (hanya `admin`/`lead` yang bisa menambah/mengundang user baru).
- **Login (`/login`)**: Email & Password + opsi Lupa Password (*Reset Password via Email*) + pesan info bahwa akses khusus anggota tim terdaftar.
- **Auth Callback (`/auth/callback`)**: Menukar PKCE/invite token dari email undangan atau reset password Supabase menjadi session aktif, lalu mengarahkan ke `/auth/set-password` (jika undangan/reset) atau `/` (jika login biasa).
- **Set Password (`/auth/set-password`)**: Halaman aktivasi pertama kali bagi user yang baru diundang lewat email (set password permanen + konfirmasi nama/jabatan) dan halaman pembaruan password untuk alur lupa password.

#### 10. Monitoring KPI Tim (`/team` — Khusus `admin` & `lead`)
- **Ringkasan Tim Bulanan**: Rata-rata skor KPI tim, jumlah anggota yang Lulus vs Perlu Evaluasi, total task selesai & delay seluruh tim pada bulan aktif.
- **Tabel / Kartu Performa Anggota**: Menampilkan daftar semua user aktif beserta `job_title`, Overall Score, Predikat Performa, breakdown 6 aspek KPI, dan rasio task selesai.
- **Drill-Down Detail Anggota**: Klik anggota untuk membuka tampilan detail KPI bulanan milik anggota tersebut (read-only atau dengan izin review Aspek Non-Task), lengkap dengan tombol **Ekspor Excel 6-Sheet** milik anggota terkait.

#### 11. Manajemen User & Tambah Anggota (`/team/users` — Khusus `admin`, opsional `lead`)
- **Daftar Pengguna**: Tabel/kartu user berisi Nama, Email, Jabatan (`job_title`), Role Akses (`admin` / `lead` / `member`), Status (`Aktif` / `Pending Undangan` / `Nonaktif`), dan tanggal bergabung.
- **Modal `+ Tambah User Baru`** (diproses via Next.js Server Route Handler `/api/admin/users` yang terlindungi RBAC):
  - **Mode A — Undang via Email (*Recommended*)**: Input Nama Lengkap, Email, Jabatan (`job_title`), dan Role Akses → sistem memanggil `supabase.auth.admin.inviteUserByEmail()` sehingga user menerima email undangan untuk set password sendiri.
  - **Mode B — Buat Akun Langsung**: Input Nama Lengkap, Email, Jabatan, Role Akses, dan Password Awal → sistem memanggil `supabase.auth.admin.createUser({ email_confirm: true })` sehingga akun langsung siap dipakai login.
- **Aksi Kelola User**: Ubah jabatan/role akses, kirim ulang undangan (jika masih pending), serta nonaktifkan/aktifkan kembali akses user (`is_active`) tanpa menghapus riwayat KPI historisnya.

### 4.3 Persyaratan UX Kenyamanan & Anti-Tertukar Bulan (UX Guardrails)
Di luar formula dan 6 aspek KPI yang tetap 100% sama, v2 wajib menghadirkan **pengalaman input yang nyaman, jelas, dan anti-tertukar bulan** (mengatasi pain point utama pada sistem lama di mana tanggal default Wawasan & Task tidak sinkron dengan bulan yang sedang dilihat dan halaman berpindah bulan secara diam-diam):

1. **Sinkronisasi Bulan Aktif Global & Indikator Arsip**:
   - Periode bulan aktif (`currentMonth`) persisten lintas seluruh halaman (`Overview`, `Tasks`, `Wawasan`, `Aspects`, `Projects`) melalui URL `?month=YYYY-MM` + global state — tidak pernah reset saat pindah menu sidebar.
   - Jika pengguna sedang melihat bulan selain bulan berjalan hari ini (misal sedang melengkapi arsip bulan lalu), tampilkan **bar/pill pengingat halus**: *"Sedang melihat periode arsip: Oktober 2026"* disertai tombol 1-klik **"Kembali ke Bulan Ini"**.
2. **Default Tanggal Pintar Mengikuti Konteks Bulan Aktif**:
   - Saat membuka **Task Modal** maupun **Wawasan Modal**:
     - Jika `currentMonth === bulan berjalan hari ini`, tanggal default otomatis diisi **hari ini (`today`)**.
     - Jika `currentMonth !== bulan berjalan hari ini` (sedang membuka bulan lain), tanggal default otomatis berada **di dalam `currentMonth`** (bukan tanggal hari ini!), sehingga input langsung tepat sasaran tanpa perlu ubah bulan manual.
   - Tersedia **Quick Date Shortcuts** di form tanggal (`Hari ini`, `Akhir minggu`, `Akhir bulan`) yang sadar konteks bulan aktif.
3. **Header Period Badge + Peringatan Lintas-Bulan (*Cross-Month Warning*)**:
   - Setiap Modal Task dan Modal Wawasan menampilkan **Period Banner** yang sangat jelas di bagian atas: *"Akan dicatat ke KPI: **[Bulan Tahun]**"*.
   - Jika tanggal yang dipilih (`end_date` pada Task atau `activity_date` pada Wawasan) jatuh di **bulan berbeda** dari `currentMonth` yang sedang dibuka:
     - Munculkan **Warning Banner (Amber)** tepat di dekat input tanggal: *"Tanggal jatuh di **November 2026**, sedangkan kamu sedang membuka **Oktober 2026**."*
     - Sediakan 2 aksi eksplisit langsung di banner:
       1. Tombol 1-klik **"Sesuaikan tanggal ke [Oktober 2026]"** (jika memang salah pilih bulan).
       2. **Pemilih Periode KPI Eksplisit (Override Opsional)**: Untuk kasus nyata task lintas-bulan (misal mulai 29 Okt, target 2 Nov), user bisa secara sadar memilih apakah tetap masuk **November 2026** atau dikunci ke **Oktober 2026** — tidak lagi dipindah diam-diam oleh sistem!
4. **Feedback Post-Save yang Jelas (No Silent Jump)**:
   - Jika item tersimpan ke bulan yang berbeda dari halaman yang sedang dibuka, halaman **tidak boleh melompat tiba-tiba tanpa penjelasan**. Tampilkan **Toast Notification** yang jelas: *"Task tersimpan di periode **November 2026**"* dengan tombol aksi **"Buka November 2026 →"**.
5. **Ergonomi Input Harian (Quality-of-Life UX)**:
   - **Undo Toast** (5 detik) saat menghapus task/wawasan atau toggle Done cepat agar aman dari salah klik.
   - **Shortcut Keyboard**: `Esc` untuk menutup modal (dengan konfirmasi ringan jika form sudah diisi/dirty agar tidak hilang tak sengaja), `Ctrl/Cmd + Enter` untuk simpan form.
   - **Inline URL Helper**: Auto-detect ikon & kategori link saat paste URL (mis. `figma.com/proto` otomatis terpilih `Prototype`, `figma.com/design` → `Design File`, `notion.so` / `docs.google` → `PRD / Spec`, `maze.co` / `loom.com` → `Research / UT`) agar input > 2 link terasa super cepat!

---

## 5. Spesifikasi Ekspor Excel Dinamis Multi-Sheet (`.xlsx` — 100% Identik)

Ekspor dijalankan di sisi klien menggunakan `exceljs` + `file-saver` dengan `workbook.calcProperties.fullCalcOnLoad = true`.
- **Format Nama File**: `KPI_Report_{YYYY-MM}_{Nama_Designer}.xlsx`
- **Kompatibilitas**: Microsoft Excel, Google Sheets, Apple Numbers.

| Sheet | Nama Worksheet | Isi & Formula Kunci |
|---|---|---|
| **Sheet 1** | `Ringkasan KPI Overall` | Metadata (Periode, Nama, Jabatan, Tanggal Ekspor), Target Minimal, Skor Akhir `=SUM(F10:F15)`, Status Kelulusan `=IF(F4>=F3,...)`, Predikat Performa. Tabel 6 Aspek (Baris 10–15) dengan link nilai aktual lintas-sheet (`'Detail Tasks'!T...`, `'Aspek Non-Task'!C4`, `'Usability Testing'!G...`, `'Aspek Non-Task'!C6`, `'Peningkatan Wawasan'!G...`, `'Aspek Non-Task'!C5`), formula Kontribusi `=ROUND(D*E/100,1)`, formula Status Evaluasi `=IF(E>=C,...)`, kolom `Penyebab` & `Pencegahan`, serta Conditional Formatting hijau (`#D1FAE5`/`#065F46`) & merah (`#FEE2E2`/`#991B1B`). |
| **Sheet 2** | `Detail Tasks` | 23 kolom inti (`A`–`W`) + 1 kolom ekstensi (`X`): No, Relasi Project, Judul Task, Tipe Project, Prioritas, Start Date, End Date, Completed Date, Done?, Hari Terlambat (`IF(AND(Done="Yes",...), MAX(0, Completed-End), MAX(0, TODAY()-End))`), Penalti/Hari (nested `IF` P1–P5), Total Penalti (`MIN(100, J*K)`), Prototype?, BizVal?, UT?, NegCase?, Skor Kualitas (formula adaptif UI vs UX sesuai settings aktif), Skor Task (`IF(Done="Yes", ROUND(MAX(0, Q*(1-L/100)),1), 0)`), Bobot P1–P5 (5..1), Weighted Score (`ROUND(R*S,1)`), PIC Validasi, **Link File Desain (Wajib)** *(mendukung multi-link bertipe `design` dipisah baris baru)*, **Link Prototype (Opsional)** *(mendukung multi-link bertipe `prototype`)*, serta kolom `X`: **Tautan Pendukung Lainnya** *(untuk link ke-3 dst. bertipe `research`/`prd`/`handoff`/`other`, tanpa mengubah koordinat formula `A:W`)*. Baris Total & Rata-rata Tertimbang (`=IF(S_tot>0, ROUND(T_tot/S_tot,1), 0)`). |
| **Sheet 3** | `Usability Testing` | 10 kolom (`A`–`J`): No, Nama Task, Relasi Project, Tipe Project, Validasi Bisnis (95%), User Testing (5%), Skor Usability (`IF(Done="Yes", IF(E="Yes",95,0)+IF(F="Yes",5,0), 0)`), Nama PIC Validasi, Status Selesai, Hyperlink Desain/Prototype. Baris Summary Rata-rata Tertimbang Usability (disinkronkan dengan web — hanya menghitung pembagi multiplier untuk task berstatus `Done="Yes"` menggunakan `SUMIFS`). |
| **Sheet 4** | `Peningkatan Wawasan` | 7 kolom (`A`–`G`): No, Tanggal, Kategori, Topik/Judul, Key Takeaways, Tautan Bukti, Poin Diperoleh. Baris Total Poin (`=SUM(G...)`) dan Nilai Aspek Wawasan (`=MIN(100, Total)`). |
| **Sheet 5** | `Aspek Non-Task` | **Tabel 1 (Baris 4–6):** Kelengkapan Design System (`C4`), Absensi (`C5`), Ketaatan SOP (`C6`) beserta Nilai Minimal, Formula Status + Conditional Formatting, dan Catatan. **Tabel 2 (Mulai Baris 8):** Daftar Tautan Design System per Relasi Project (Master Project + Custom Project) dengan clickable hyperlink. |
| **Sheet 6** | `Metodologi & Parameter` | **Tabel 1:** Referensi Fair Priority Delay Penalty (P1–P5, multiplier, penalti/hari, simulasi 2 hari). **Tabel 2:** Referensi Rubrik Checklist Kualitas Desain (UI Design vs UX Research dinamis sesuai settings aktif). |

---

## 6. Desain Database Supabase (PostgreSQL + RLS)

### 6.1 Entity Relationship Diagram (ERD)
```mermaid
erDiagram
    auth_users ||--|| profiles : "1:1 (trigger)"
    auth_users ||--o{ monthly_tasks : "1:N"
    auth_users ||--o{ monthly_wawasan_logs : "1:N"
    auth_users ||--o{ monthly_aspect_evaluations : "1:N"
    project_relations ||--o{ monthly_tasks : "optional FK (set null)"
    kpi_settings }o--|| auth_users : "updated_by (team standard)"
    project_relations }o--|| auth_users : "created_by (shared catalog)"

    profiles {
        uuid id PK
        text email
        text full_name
        text job_title
        text account_role
        boolean is_active
        uuid invited_by FK
        text avatar_url
        timestamptz created_at
        timestamptz updated_at
    }

    kpi_settings {
        uuid id PK
        text scope
        text month
        uuid updated_by FK
        numeric task_weight
        numeric design_system_weight
        numeric usability_weight
        numeric sop_weight
        numeric absensi_weight
        numeric wawasan_weight
        numeric min_overall_score
        numeric min_task_score
        numeric min_design_system_score
        numeric min_usability_score
        numeric min_sop_score
        numeric min_absensi_score
        numeric min_wawasan_score
        numeric ui_proto_weight
        numeric ui_bizval_weight
        numeric ui_negcase_weight
        numeric ui_ut_weight
        numeric ux_proto_weight
        numeric ux_bizval_weight
        numeric ux_negcase_weight
        numeric ux_ut_weight
    }

    project_relations {
        uuid id PK
        uuid created_by FK
        text name
        text description
        text default_type
        text status
        timestamptz created_at
    }

    monthly_tasks {
        uuid id PK
        uuid user_id FK
        uuid project_relation_id FK
        text month
        text title
        text project_relation
        text project_type
        text priority
        date start_date
        date end_date
        date completed_date
        text design_url
        text prototype_url
        jsonb task_links
        boolean business_validation
        boolean usability_testing
        boolean negative_case
        text pic_validation
        boolean is_done
        text notes
        timestamptz created_at
        timestamptz updated_at
    }

    monthly_wawasan_logs {
        uuid id PK
        uuid user_id FK
        text month
        text title
        text category
        date activity_date
        text key_takeaways
        text proof_url
        numeric points
        timestamptz created_at
    }

    monthly_aspect_evaluations {
        uuid id PK
        uuid user_id FK
        text month
        numeric design_system_score
        text design_system_notes
        jsonb design_system_links
        numeric absensi_score
        text absensi_notes
        numeric sop_score
        text sop_notes
        timestamptz updated_at
    }
```

### 6.2 Detail Tabel, Constraint, RBAC & Indexing
1. **`public.profiles`**:
   - Auto-dibuat via trigger `on_auth_user_created` saat `INSERT` di `auth.users` (menyalin `email`, `full_name`, `job_title`, dan `account_role` dari `raw_user_meta_data`).
   - Kolom RBAC & status: `account_role text not null default 'member' check (account_role in ('admin', 'lead', 'member'))`, `is_active boolean not null default true`, `invited_by uuid references auth.users(id) on delete set null`.
   - Helper function `public.is_admin_or_lead()` (`SECURITY DEFINER`) untuk digunakan pada RLS policy tanpa recursion.
   - RLS: `member` hanya dapat `SELECT`/`UPDATE` profil sendiri (`auth.uid() = id`, tidak bisa mengubah `account_role` sendiri); `admin`/`lead` dapat `SELECT` seluruh profil tim; `admin` dapat `UPDATE` `account_role`, `job_title`, dan `is_active` anggota.
2. **`public.kpi_settings` *(Standar Seragam Se-Tim)***:
   - Menggunakan konfigurasi global tim (`scope = 'team'`, `unique(scope, month)` dengan default `month = 'default'`, plus `updated_by uuid`) sehingga seluruh anggota tim dinilai dengan bobot 6 aspek, rubrik UI/UX, dan target kelulusan yang 100% seragam.
   - Check constraint wajib di database:
     - `task_weight + design_system_weight + usability_weight + sop_weight + absensi_weight + wawasan_weight = 100`
     - `ui_proto_weight + ui_bizval_weight + ui_negcase_weight + ui_ut_weight = 100`
     - `ux_proto_weight + ux_bizval_weight + ux_negcase_weight + ux_ut_weight = 100`
   - RLS: Semua user terautentikasi (`auth.role() = 'authenticated'`) dapat `SELECT`; hanya `public.is_admin_or_lead()` yang dapat `INSERT` / `UPDATE`.
3. **`public.project_relations` *(Master Katalog Project Bersama Se-Tim)***:
   - Menggunakan `created_by uuid references auth.users(id) on delete set null` (shared team catalog), `default_type in ('UX Research', 'UI Design')`, `status in ('active', 'archived')`.
   - Index: `idx_project_relations_status (status, name)`.
   - RLS: Semua user terautentikasi dapat `SELECT`; hanya `public.is_admin_or_lead()` yang dapat `INSERT` / `UPDATE` / `DELETE`.
4. **`public.monthly_tasks`**:
   - `project_type in ('UX Research', 'UI Design')`, `priority in ('P1', 'P2', 'P3', 'P4', 'P5')`.
   - Menambahkan kolom **`task_links jsonb not null default '[]'::jsonb`** untuk menyimpan **multi-link (> 2 tautan)** dalam format array `[{ id, type: 'design' | 'prototype' | 'research' | 'prd' | 'handoff' | 'other', label, url }]`. Kolom `design_url` & `prototype_url` tetap disinkronisasi otomatis dengan link `design` & `prototype` pertama demi kompatibilitas penuh dengan data lama & query ringan.
   - Menambahkan opsional `project_relation_id uuid references public.project_relations(id) on delete set null` sambil tetap mempertahankan kolom `project_relation text` agar kompatibel penuh dengan data historis dan ekspor Excel.
   - Index: `idx_monthly_tasks_user_month (user_id, month)`.
   - RLS: `SELECT` jika `auth.uid() = user_id OR public.is_admin_or_lead()`; `INSERT`/`UPDATE`/`DELETE` jika `auth.uid() = user_id`.
5. **`public.monthly_wawasan_logs`**:
   - `category in ('Sharing Session', 'Design Critique', 'Course/Workshop', 'Case Study/Article', 'Benchmark Analysis')`.
   - Index: `idx_monthly_wawasan_user_month (user_id, month)`.
   - RLS: `SELECT` jika `auth.uid() = user_id OR public.is_admin_or_lead()`; `INSERT`/`UPDATE`/`DELETE` jika `auth.uid() = user_id`.
6. **`public.monthly_aspect_evaluations`**:
   - Unique constraint: `unique(user_id, month)`.
   - `design_system_links jsonb default '{}'::jsonb` sebagai penyimpanan terstruktur utama (tidak perlu lagi hack parsing string di dalam `design_system_notes`).
   - Index: `idx_monthly_aspects_user_month (user_id, month)`.
   - RLS: `SELECT` jika `auth.uid() = user_id OR public.is_admin_or_lead()`; `INSERT`/`UPDATE` jika `auth.uid() = user_id OR public.is_admin_or_lead()` (memungkinkan Lead mereview/mengisi evaluasi non-task bila diperlukan).
7. **Riwayat PIC Validasi (Cloud-Synced)**:
   - Alih-alih mengandalkan `localStorage` saja, autocomplete PIC diambil dari distinct `pic_validation` di tabel `monthly_tasks` milik user (via query/RPC ringan), sehingga lintas perangkat tetap sinkron.

---

## 7. Strategi Deployment Cloudflare Workers (Next.js + OpenNext) & Keamanan

### 7.1 Alur Branching & Environment
- **`staging`** → Preview / Staging Worker di Cloudflare (`staging.<domain>` atau `*.workers.dev`).
- **`live` (atau `main`)** → Production Worker di Cloudflare (`<custom-domain>`).
- Build & deploy menggunakan **`@opennextjs/cloudflare`** (`opennextjs-cloudflare build` + `wrangler deploy`) dengan konfigurasi `wrangler.jsonc` (`compatibility_flags: ["nodejs_compat"]`).

### 7.2 Environment Variables (Cloudflare Workers & Lokal)
| Variabel | Kegunaan | Exposure |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Endpoint project Supabase | Client-safe |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable / Anon Key Supabase (diamankan oleh RLS) | Client-safe |
| `SUPABASE_SERVICE_ROLE_KEY` | **Khusus Server-Side Route Handler `/api/admin/users`** (tambah/undang/kelola user via `auth.admin.*`) | **Server-Only Cloudflare Worker Secret** *(WAJIB tanpa prefix `NEXT_PUBLIC_`)* |

> [!CAUTION]
> `SUPABASE_SERVICE_ROLE_KEY` **tidak boleh pernah** diberi prefix `NEXT_PUBLIC_` atau masuk ke client bundle. Setiap panggilan ke `/api/admin/users` **wajib memverifikasi sesi JWT pemanggil** (`supabase.auth.getUser()`) dan memastikan `profiles.account_role IN ('admin', 'lead')` sebelum menjalankan aksi admin.

### 7.3 Konfigurasi Supabase Auth untuk Cloudflare Workers
- **Site URL**: `https://<production-domain>`
- **Additional Redirect URLs**:
  - `https://<production-domain>/auth/callback`
  - `https://<staging-domain>/auth/callback`
  - `https://*.workers.dev/auth/callback` (untuk preview Worker Cloudflare)
  - `http://localhost:3000/auth/callback`
- **Email Auth (Invite-Only)**: Nonaktifkan *Allow new users to sign up* di Supabase Auth Dashboard sehingga tidak ada public self-register. Aktifkan PKCE flow untuk email undangan & reset password; route `/auth/callback/route.ts` menggunakan `createServerClient` dari `@supabase/ssr`.

### 7.4 Non-Functional Requirements (NFR)
- **Performa**: First Contentful Paint (FCP) < 1.5 detik via Cloudflare Global CDN; query dashboard menggunakan `Promise.all` (dan idealnya 1 batch query 6 bulan sekaligus untuk grafik tren, bukan 15 query terpisah seperti di sistem lama).
- **Responsivitas**: Mobile-first / adaptif penuh untuk Desktop (`1280px–1440px+`), Tablet (`768px–1023px`), dan Mobile (`375px–767px`).
- **Keamanan**: Security headers di Cloudflare (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`), validasi URL (`http://` / `https://` only untuk mencegah `javascript:` XSS pada link Figma/Bukti).
- **Kualitas Kode**: Strict TypeScript (`noImplicitAny`, build gagal jika ada error tipe) + unit test wajib untuk seluruh fungsi di `kpiCalculator` (P1–P5 delay, UI/UX rubric, usability score, wawasan cap, overall score, edge cases).

---

## 8. Persiapan Tahap 2: Inventaris Layar & Komponen untuk Desain UI

Daftar berikut menjadi checklist layar dan komponen utama saat kita melakukan **Step 2 (Design & UI Brainstorming)**:

### 8.1 Daftar Layar (11 Screens)
1. **Login** (`/login`) — Invite-Only login + Forgot Password + info akses khusus tim
2. **Set / Reset Password** (`/auth/set-password`) — Aktivasi akun dari email undangan & reset password
3. **Overview Dashboard** (`/`) — Hero Overall KPI, 6 Aspects Breakdown, Monthly Focus, 4 Quick Metrics, 6-Month Trend Chart, Recent Activity, Quick Action Hub, Task Table
4. **Task & Kualitas Desain** (`/tasks`) — 4 Task Metrics, Search + Multi-Filter Bar, Full Task Table (dengan Multi-Link > 2)
5. **Relasi Project & Modul** (`/projects`) — Master Project Bersama Se-Tim (Manage oleh Admin/Lead, Read-Only untuk Member)
6. **Peningkatan Wawasan** (`/wawasan`) — 3 Wawasan Metrics, Category Filter Pills, Learning Feed Cards
7. **Aspek Non-Task** (`/aspects`) — 3 Interactive Evaluation Cards (Slider + Target Badge + Design System Project Links + Notes)
8. **Riwayat & Arsip KPI** (`/history`) — Daftar Kartu Arsip Bulanan dengan 6-Aspect Breakdown + Quick Export Excel
9. **Bobot & Rumus** (`/settings`) & **Dasar Rumus** (`/methodology`) — Profil Pribadi + Standar Bobot & Rubrik Tim (Edit oleh Admin/Lead, Read-Only untuk Member)
10. **Monitoring KPI Tim** (`/team` — Khusus `admin` & `lead`) — Summary Tim, Tabel/Kartu Anggota, Drill-Down Detail KPI Anggota & Export Excel per User
11. **Manajemen User** (`/team/users` — Khusus `admin` & `lead`) — Daftar User, Tambah/Undang User Baru (Invite-Only), Atur Role & Status Aktif

### 8.2 Daftar Modal & Komponen Kritis
- **Task Create/Edit Modal** (2-kolom desktop, Header Active Period Banner, inline Quick-Add Project, Smart Date + Cross-Month Warning Banner & Explicit Period Selector, **Dynamic Multi-Link Repeater > 2 tautan dengan auto-detect kategori**, Quality Toggles dengan badge kontribusi Usability, PIC Autocomplete + Chips, Live Preview Score Card)
- **Wawasan Create/Edit Modal** (Header Active Period Banner, Category Pills dengan auto-points, Smart Date + Cross-Month Warning Banner, Key Takeaways)
- **Project Create/Edit Modal** (Default Type selector, Status Active/Archived)
- **Add / Invite User Modal** (Tab *Undang via Email* vs *Buat Akun Langsung*, Nama, Email, Jabatan, Role Akses `member`/`lead`/`admin`)
- **Global Shell & Feedback**: Sidebar / Mobile Drawer (dengan section menu Tim kondisional berbasis RBAC), Monthly Cycle Widget, Global Persistent Month Switcher + **"Sedang Melihat Arsip / Kembali ke Bulan Ini" Bar**, Export Excel Button, Toast System (termasuk **Undo Toast** & **Cross-Month Redirect Toast**), Multi-Link Popover di Task Table, Empty States & Skeleton Loaders.

---

## 9. Temuan Audit Sistem Lama (Wajib Diperbaiki di v2)

Saat mempelajari seluruh codebase KPiX eksisting, ditemukan **8 bug & inkonsistensi** berikut yang harus kita bereskan di sistem baru:

| No | Lokasi di Sistem Lama | Masalah Ditemukan | Solusi di KPiX v2 |
|---|---|---|---|
| 1 | `app/settings/page.tsx` | `totalWeight` hanya menjumlahkan 5 aspek (lupa memasukkan `usability_weight`), sehingga dengan konfigurasi default hasilnya `85%` dan tombol Simpan terkunci. | Jumlahkan ke-6 aspek (`task + design_system + usability + sop + wawasan + absensi = 100%`) baik di UI maupun constraint DB. |
| 2 | Semua halaman (`page.tsx`, `tasks`, `aspects`, `wawasan`, `projects`) | `currentMonth` di-hardcode `'2026-10'`; tautan `/?month=YYYY-MM` dari halaman Riwayat tidak pernah dibaca. | Default ke bulan kalender berjalan (`YYYY-MM`), baca & sinkronkan `?month=` di URL serta global state antar halaman. |
| 3 | `app/tasks/page.tsx` & `lib/excelExporter.ts` | Memanggil `calculateMonthlyTaskPerformance(tasks)` tanpa meneruskan `settings`, sehingga kustomisasi rubrik kualitas tidak diterapkan di summary Tasks & Excel. | Selalu teruskan objek `settings` aktif ke semua pemanggilan kalkulator KPI. |
| 4 | `lib/excelExporter.ts` (Sheet 3) vs `lib/kpiCalculator.ts` | Web menghitung `usability_score` hanya membagi dengan multiplier task yang `is_done`, sedangkan formula Excel membagi dengan total multiplier **semua** task (termasuk yang belum selesai). | Selaraskan formula Sheet 3 Excel menggunakan `SUMIFS('Detail Tasks'!S:S, 'Detail Tasks'!I:I, "Yes")` agar angka Excel dan Web 100% identik. |
| 5 | `FigmaSpotlight.tsx`, `app/history/page.tsx`, `app/settings/page.tsx` | Masih ada label lama `"Lima aspek berbobot"` dan kartu Riwayat hanya menampilkan 5 aspek (missing **Usability & Validasi**). | Perbarui semua UI, kartu Riwayat, dan copy agar konsisten menampilkan **6 Aspek KPI**. |
| 6 | `components/Sidebar.tsx` | Kartu siklus bulanan (`Siklus Oktober`, `82%`, `6 hari menuju finalisasi KPI`) masih hardcoded. | Hitung dinamis berdasarkan jumlah hari berjalan vs total hari pada bulan terpilih. |
| 7 | `components/FigmaPerformanceDetail.tsx` | Garis baseline target pada grafik tren 6 bulan di-hardcode `80.0`. | Gunakan `settings.min_overall_score` secara dinamis. |
| 8 | `app/page.tsx` (Trend Fetching) & `next.config.mjs` | Fetch tren 6 bulan melakukan 15 query terpisah (3 tabel × 5 bulan) + `ignoreBuildErrors: true`. | Optimasi menjadi 3 query range (`gte`/`lte` 6 bulan) di Supabase + aktifkan strict TypeScript build checks & Auth Guard. |

---

## 10. Ringkasan Keputusan Final (PRD Locked — Siap Tahap 2)

Seluruh keputusan produk, data, dan arsitektur telah dikunci:
- **Paritas KPI**: 100% sama persis (6 Aspek KPI berbobot, Fair Priority Delay Engine P1–P5, Rubrik Adaptif UI vs UX, Usability 95%/5%, Wawasan cap 100, Ekspor Excel 6-sheet berformula dinamis).
- **Tech Stack & Infra**: **Next.js (App Router)** + TypeScript (Strict) + Tailwind CSS + **Supabase** (`@supabase/ssr`, PostgreSQL, RLS) + **Cloudflare Workers** (`@opennextjs/cloudflare`).
- **Model Pengguna & Akses**: **Multi-User Invite-Only** dengan RBAC (`admin`, `lead`, `member`) — tanpa `/register` publik; Admin/Lead dapat menambah/mengundang user baru (`/team/users`) dan memantau KPI seluruh tim (`/team`).
- **Standarisasi Tim**: **Bobot KPI (6 aspek), Rubrik Kualitas, & Master Relasi Project** bersifat **seragam se-tim** (dikelola Admin/Lead, dipakai bersama seluruh anggota).
- **Peningkatan UX Utama**: **Multi-Link Task (> 2 tautan)** dengan auto-detect kategori, serta **UX Anti-Tertukar Bulan** (Smart Date Default, Active Period Banner, Cross-Month Warning + Override, Indikator Mode Arsip, & No Silent Jump).

> **Langkah Selanjutnya (Step 2):** Brainstorming arah visual, *design system*, *information hierarchy*, dan layout untuk 11 layar utama!
