begin;

create table public.onboarding_diagnostic_results (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  subject_slug text not null,
  subject_name text not null,
  score_percent int not null check (score_percent between 0 and 100),
  correct_count int not null check (correct_count >= 0),
  total_count int not null check (total_count > 0 and correct_count <= total_count),
  level_label text not null check (level_label in ('Foundations', 'Developing', 'Proficient', 'Advanced')),
  topic_breakdown jsonb not null default '[]'::jsonb,
  completed_at timestamptz not null default now(),
  unique (student_id, subject_slug)
);

create index onboarding_diagnostic_results_student_idx
  on public.onboarding_diagnostic_results (student_id, completed_at desc);

alter table public.onboarding_diagnostic_results enable row level security;

create policy onboarding_diagnostics_student_select
  on public.onboarding_diagnostic_results
  for select
  to authenticated
  using (auth.uid() = student_id);

create policy onboarding_diagnostics_student_insert
  on public.onboarding_diagnostic_results
  for insert
  to authenticated
  with check (auth.uid() = student_id);

create policy onboarding_diagnostics_student_update
  on public.onboarding_diagnostic_results
  for update
  to authenticated
  using (auth.uid() = student_id)
  with check (auth.uid() = student_id);

create policy onboarding_diagnostics_tutor_select
  on public.onboarding_diagnostic_results
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.bookings as b
      join public.tutor_profiles as tp on tp.id = b.tutor_id
      where tp.user_id = auth.uid()
        and b.student_id = onboarding_diagnostic_results.student_id
    )
  );

revoke all on public.onboarding_diagnostic_results from public, anon, authenticated;
grant select, insert, update on public.onboarding_diagnostic_results to authenticated;
grant all on public.onboarding_diagnostic_results to service_role;

commit;
