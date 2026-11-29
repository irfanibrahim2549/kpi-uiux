-- ============================================================================
-- KPiX v2 — Supabase PostgreSQL Schema, Triggers, Constraints & RLS Policies
-- ============================================================================
-- Run this script in Supabase Dashboard -> SQL Editor.
-- Idempotent where possible. Designed for Invite-Only Multi-User RBAC.

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES (1:1 with auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '',
  job_title text not null default 'UI/UX Designer',
  account_role text not null default 'member' check (account_role in ('admin', 'lead', 'member')),
  is_active boolean not null default true,
  invited_by uuid references auth.users(id) on delete set null,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Security-definer helper to avoid infinite RLS recursion
create or replace function public.is_admin_or_lead()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and is_active = true
      and account_role in ('admin', 'lead')
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and is_active = true
      and account_role = 'admin'
  );
$$;

-- Trigger: auto-create profile on auth.users insert
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  v_role := coalesce(new.raw_user_meta_data->>'account_role', 'member');
  if v_role not in ('admin', 'lead', 'member') then
    v_role := 'member';
  end if;

  insert into public.profiles (id, email, full_name, job_title, account_role, invited_by)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(nullif(new.raw_user_meta_data->>'job_title', ''), 'UI/UX Designer'),
    v_role,
    case
      when (new.raw_user_meta_data->>'invited_by') ~ '^[0-9a-fA-F-]{36}$'
      then (new.raw_user_meta_data->>'invited_by')::uuid
      else null
    end
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
        updated_at = now();

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. KPI SETTINGS (Team-Wide Standardized Weights, Rubrics & Passing Grades)
-- ----------------------------------------------------------------------------
create table if not exists public.kpi_settings (
  id uuid primary key default gen_random_uuid(),
  scope text not null default 'team' check (scope = 'team'),
  month text not null default 'default',
  updated_by uuid references auth.users(id) on delete set null,
  -- 6 Aspect Weights (MUST SUM TO 100)
  task_weight numeric not null default 35,
  design_system_weight numeric not null default 20,
  usability_weight numeric not null default 15,
  sop_weight numeric not null default 15,
  wawasan_weight numeric not null default 10,
  absensi_weight numeric not null default 5,
  -- Passing Grades (0-100)
  min_overall_score numeric not null default 80,
  min_task_score numeric not null default 75,
  min_design_system_score numeric not null default 75,
  min_usability_score numeric not null default 80,
  min_sop_score numeric not null default 80,
  min_wawasan_score numeric not null default 70,
  min_absensi_score numeric not null default 90,
  -- Adaptive Quality Rubric: UI Design (MUST SUM TO 100)
  ui_proto_weight numeric not null default 5,
  ui_bizval_weight numeric not null default 47.5,
  ui_negcase_weight numeric not null default 37.5,
  ui_ut_weight numeric not null default 10,
  -- Adaptive Quality Rubric: UX Research (MUST SUM TO 100)
  ux_proto_weight numeric not null default 5,
  ux_bizval_weight numeric not null default 57.5,
  ux_negcase_weight numeric not null default 27.5,
  ux_ut_weight numeric not null default 10,
  updated_at timestamptz not null default now(),
  constraint kpi_settings_scope_month_unique unique (scope, month),
  constraint kpi_settings_weights_sum_100 check (
    task_weight + design_system_weight + usability_weight + sop_weight + wawasan_weight + absensi_weight = 100
  ),
  constraint kpi_settings_ui_rubric_sum_100 check (
    ui_proto_weight + ui_bizval_weight + ui_negcase_weight + ui_ut_weight = 100
  ),
  constraint kpi_settings_ux_rubric_sum_100 check (
    ux_proto_weight + ux_bizval_weight + ux_negcase_weight + ux_ut_weight = 100
  )
);

-- ----------------------------------------------------------------------------
-- 3. PROJECT RELATIONS (Shared Team Master Catalog)
-- ----------------------------------------------------------------------------
create table if not exists public.project_relations (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references auth.users(id) on delete set null,
  name text not null,
  description text not null default '',
  default_type text not null default 'UI Design' check (default_type in ('UI Design', 'UX Research')),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_project_relations_status
  on public.project_relations (status, name);

-- ----------------------------------------------------------------------------
-- 4. MONTHLY TASKS (Pillar 1 + Pillar 3 source + Multi-Link > 2)
-- ----------------------------------------------------------------------------
create table if not exists public.monthly_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_relation_id uuid references public.project_relations(id) on delete set null,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  title text not null,
  project_relation text not null,
  project_type text not null default 'UI Design' check (project_type in ('UI Design', 'UX Research')),
  priority text not null default 'P3' check (priority in ('P1', 'P2', 'P3', 'P4', 'P5')),
  start_date date not null,
  end_date date not null,
  completed_date date,
  design_url text not null default '',
  prototype_url text not null default '',
  task_links jsonb not null default '[]'::jsonb,
  business_validation boolean not null default false,
  usability_testing boolean not null default false,
  negative_case boolean not null default false,
  pic_validation text not null default '',
  is_done boolean not null default false,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_monthly_tasks_user_month
  on public.monthly_tasks (user_id, month);

-- ----------------------------------------------------------------------------
-- 5. MONTHLY WAWASAN LOGS (Pillar 5 — Capped at 100 pts)
-- ----------------------------------------------------------------------------
create table if not exists public.monthly_wawasan_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  title text not null,
  category text not null check (category in (
    'Sharing Session',
    'Design Critique',
    'Course/Workshop',
    'Case Study/Article',
    'Benchmark Analysis'
  )),
  activity_date date not null,
  key_takeaways text not null default '',
  proof_url text not null default '',
  points numeric not null default 20 check (points >= 5 and points <= 50),
  created_at timestamptz not null default now()
);

create index if not exists idx_monthly_wawasan_user_month
  on public.monthly_wawasan_logs (user_id, month);

-- ----------------------------------------------------------------------------
-- 6. MONTHLY ASPECT EVALUATIONS (Pillars 2, 4, 6 — Non-Task)
-- ----------------------------------------------------------------------------
create table if not exists public.monthly_aspect_evaluations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  design_system_score numeric not null default 0 check (design_system_score >= 0 and design_system_score <= 100),
  design_system_notes text not null default '',
  design_system_links jsonb not null default '{}'::jsonb,
  absensi_score numeric not null default 0 check (absensi_score >= 0 and absensi_score <= 100),
  absensi_notes text not null default '',
  sop_score numeric not null default 0 check (sop_score >= 0 and sop_score <= 100),
  sop_notes text not null default '',
  updated_at timestamptz not null default now(),
  constraint monthly_aspect_evaluations_user_month_unique unique (user_id, month)
);

create index if not exists idx_monthly_aspects_user_month
  on public.monthly_aspect_evaluations (user_id, month);

-- ----------------------------------------------------------------------------
-- 7. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.kpi_settings enable row level security;
alter table public.project_relations enable row level security;
alter table public.monthly_tasks enable row level security;
alter table public.monthly_wawasan_logs enable row level security;
alter table public.monthly_aspect_evaluations enable row level security;

-- PROFILES policies
drop policy if exists "profiles_select_self_or_lead" on public.profiles;
create policy "profiles_select_self_or_lead"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin_or_lead());

drop policy if exists "profiles_update_self_safe" on public.profiles;
create policy "profiles_update_self_safe"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and account_role = (select p.account_role from public.profiles p where p.id = auth.uid())
    and is_active = (select p.is_active from public.profiles p where p.id = auth.uid())
  );

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
  on public.profiles for update
  using (public.is_admin());

-- KPI_SETTINGS policies (All authenticated read; Admin/Lead write)
drop policy if exists "kpi_settings_select_auth" on public.kpi_settings;
create policy "kpi_settings_select_auth"
  on public.kpi_settings for select
  using (auth.role() = 'authenticated');

drop policy if exists "kpi_settings_insert_lead" on public.kpi_settings;
create policy "kpi_settings_insert_lead"
  on public.kpi_settings for insert
  with check (public.is_admin_or_lead());

drop policy if exists "kpi_settings_update_lead" on public.kpi_settings;
create policy "kpi_settings_update_lead"
  on public.kpi_settings for update
  using (public.is_admin_or_lead())
  with check (public.is_admin_or_lead());

-- PROJECT_RELATIONS policies (All authenticated read; Admin/Lead write)
drop policy if exists "project_relations_select_auth" on public.project_relations;
create policy "project_relations_select_auth"
  on public.project_relations for select
  using (auth.role() = 'authenticated');

drop policy if exists "project_relations_write_lead" on public.project_relations;
create policy "project_relations_write_lead"
  on public.project_relations for all
  using (public.is_admin_or_lead())
  with check (public.is_admin_or_lead());

-- MONTHLY_TASKS policies (Self CRUD; Admin/Lead read team)
drop policy if exists "monthly_tasks_select" on public.monthly_tasks;
create policy "monthly_tasks_select"
  on public.monthly_tasks for select
  using (auth.uid() = user_id or public.is_admin_or_lead());

drop policy if exists "monthly_tasks_insert" on public.monthly_tasks;
create policy "monthly_tasks_insert"
  on public.monthly_tasks for insert
  with check (auth.uid() = user_id);

drop policy if exists "monthly_tasks_update" on public.monthly_tasks;
create policy "monthly_tasks_update"
  on public.monthly_tasks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "monthly_tasks_delete" on public.monthly_tasks;
create policy "monthly_tasks_delete"
  on public.monthly_tasks for delete
  using (auth.uid() = user_id);

-- MONTHLY_WAWASAN_LOGS policies (Self CRUD; Admin/Lead read team)
drop policy if exists "monthly_wawasan_select" on public.monthly_wawasan_logs;
create policy "monthly_wawasan_select"
  on public.monthly_wawasan_logs for select
  using (auth.uid() = user_id or public.is_admin_or_lead());

drop policy if exists "monthly_wawasan_insert" on public.monthly_wawasan_logs;
create policy "monthly_wawasan_insert"
  on public.monthly_wawasan_logs for insert
  with check (auth.uid() = user_id);

drop policy if exists "monthly_wawasan_update" on public.monthly_wawasan_logs;
create policy "monthly_wawasan_update"
  on public.monthly_wawasan_logs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "monthly_wawasan_delete" on public.monthly_wawasan_logs;
create policy "monthly_wawasan_delete"
  on public.monthly_wawasan_logs for delete
  using (auth.uid() = user_id);

-- MONTHLY_ASPECT_EVALUATIONS policies (Self + Admin/Lead can read & review/upsert)
drop policy if exists "monthly_aspects_select" on public.monthly_aspect_evaluations;
create policy "monthly_aspects_select"
  on public.monthly_aspect_evaluations for select
  using (auth.uid() = user_id or public.is_admin_or_lead());

drop policy if exists "monthly_aspects_insert" on public.monthly_aspect_evaluations;
create policy "monthly_aspects_insert"
  on public.monthly_aspect_evaluations for insert
  with check (auth.uid() = user_id or public.is_admin_or_lead());

drop policy if exists "monthly_aspects_update" on public.monthly_aspect_evaluations;
create policy "monthly_aspects_update"
  on public.monthly_aspect_evaluations for update
  using (auth.uid() = user_id or public.is_admin_or_lead())
  with check (auth.uid() = user_id or public.is_admin_or_lead());
