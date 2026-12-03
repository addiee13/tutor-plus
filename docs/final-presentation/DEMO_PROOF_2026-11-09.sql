-- Read-only classroom & final-demo verification queries.
-- Run in the TutorPlus Supabase SQL Editor to show backend-to-frontend table population
-- across Identity, Discovery, Bookings/Payments, Sessions, Diagnostics/Learning, Reviews, and Notifications.

-- 1. Core table row counts across all sprints
select '01 profiles' as table_name, count(*)::text as row_count, max(updated_at)::text as latest_utc from public.profiles
union all
select '02 tutor_profiles (published)', count(*)::text, max(updated_at)::text from public.tutor_profiles where publication_state = 'published'
union all
select '03 availability_rules (active)', count(*)::text, max(updated_at)::text from public.availability_rules where active = true
union all
select '04 bookings', count(*)::text, max(updated_at)::text from public.bookings
union all
select '05 payments', count(*)::text, max(updated_at)::text from public.payments
union all
select '06 session_plans', count(*)::text, max(updated_at)::text from public.session_plans
union all
select '07 onboarding_diagnostic_results', count(*)::text, max(completed_at)::text from public.onboarding_diagnostic_results
union all
select '08 assessments', count(*)::text, max(updated_at)::text from public.assessments
union all
select '09 assessment_attempts', count(*)::text, max(submitted_at)::text from public.assessment_attempts
union all
select '10 study_plans', count(*)::text, max(updated_at)::text from public.study_plans
union all
select '11 reviews', count(*)::text, max(created_at)::text from public.reviews
union all
select '12 resources (active)', count(*)::text, max(updated_at)::text from public.resources where active = true
union all
select '13 notifications', count(*)::text, max(created_at)::text from public.notifications
order by table_name;

-- 2. Recent onboarding diagnostic results (populates /dashboard, /assessments/diagnostic, /bookings/[id], /sessions/[id], /tutor-studio)
select d.subject_name, d.level_label, d.score_percent, d.correct_count, d.total_count, d.completed_at
from public.onboarding_diagnostic_results d
order by d.completed_at desc
limit 5;

-- 3. Recent bookings and payments (populates /bookings and /bookings/[id])
select b.id as booking_id, b.status as booking_status, b.mode, b.price_minor, b.currency, p.state as payment_state, b.starts_at
from public.bookings b
left join public.payments p on p.booking_id = b.id
order by b.created_at desc
limit 5;

-- 4. Recent session plans (populates /sessions/[id] shared goals + tutor agenda)
select sp.booking_id, left(sp.student_goals, 60) as goals_preview, left(sp.tutor_agenda, 60) as agenda_preview, sp.student_updated_at, sp.tutor_updated_at
from public.session_plans sp
order by coalesce(sp.tutor_updated_at, sp.student_updated_at) desc nulls last
limit 5;

-- 5. Recent AI assistant requests (populates /assistant and /progress AI summary)
select model, state, question_chars, output_chars, created_at, finished_at
from private.assistant_requests
order by created_at desc
limit 5;
