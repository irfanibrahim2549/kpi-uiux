-- ============================================================================
-- KPiX v2 — Default Team Seed Data (KPI Settings & Master Project Relations)
-- ============================================================================

insert into public.kpi_settings (
  scope, month,
  task_weight, design_system_weight, usability_weight, sop_weight, wawasan_weight, absensi_weight,
  min_overall_score, min_task_score, min_design_system_score, min_usability_score, min_sop_score, min_wawasan_score, min_absensi_score,
  ui_proto_weight, ui_bizval_weight, ui_negcase_weight, ui_ut_weight,
  ux_proto_weight, ux_bizval_weight, ux_negcase_weight, ux_ut_weight
)
values (
  'team', 'default',
  35, 20, 15, 15, 10, 5,
  80, 75, 75, 80, 80, 70, 90,
  5, 47.5, 37.5, 10,
  5, 57.5, 27.5, 10
)
on conflict (scope, month) do nothing;

insert into public.project_relations (name, description, default_type, status)
select v.name, v.description, v.default_type, v.status
from (
  values
    ('Checkout Core', 'Alur pembayaran, voucher, metode bayar, dan konfirmasi transaksi utama.', 'UI Design', 'active'),
    ('KPiX Design System', 'Library komponen Figma, token warna Dark/Light, dan panduan handoff.', 'UI Design', 'active'),
    ('Merchant Portal', 'Dashboard seller, KYC onboarding, serta riset usability payout merchant.', 'UX Research', 'active'),
    ('Mobile App Core', 'Navigasi utama iOS/Android, empty states, dan sistem notifikasi.', 'UI Design', 'active'),
    ('Growth & Acquisition', 'Eksperimen funnel pendaftaran, referral, dan validasi landing page.', 'UX Research', 'active'),
    ('Legacy Admin v1', 'Panel internal lama yang sudah digantikan oleh Merchant Portal v2.', 'UI Design', 'archived')
) as v(name, description, default_type, status)
where not exists (
  select 1 from public.project_relations pr where pr.name = v.name
);
