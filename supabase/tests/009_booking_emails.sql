\set ON_ERROR_STOP on
begin;
set local timezone='UTC';
create function pg_temp.check_booking_email(condition boolean,label text) returns void language plpgsql as $$
begin
  if condition is distinct from true then raise exception 'FAIL: %',label; end if;
  raise notice 'PASS: %',label;
end;
$$;
insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
select ('91000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
  'booking-email-'||n||'@example.invalid',now(),
  jsonb_build_object('display_name','Booking email '||n,'adult_attested',true,'role',case when n=2 then 'tutor' else 'student' end)
from generate_series(1,6) n;
insert into auth.sessions(id,user_id,created_at,updated_at)
select ('92000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
  ('91000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,now(),now()
from generate_series(1,6) n;
-- Student is also an administrator: only one intent may be queued for that account.
insert into public.user_roles(user_id,role)
select ('91000000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'administrator' from unnest(array[1,3,4,5]) n;
update public.profiles set status='inactive' where id='91000000-0000-4000-8000-000000000004';
update auth.users set email_confirmed_at=null where id='91000000-0000-4000-8000-000000000005';
update public.profiles set timezone='America/New_York' where id='91000000-0000-4000-8000-000000000001';
insert into public.tutor_profiles(id,user_id,public_display_name,headline,bio,hourly_rate_minor)
values('94000000-0000-4000-8000-000000000001','91000000-0000-4000-8000-000000000002',
  'Booking email tutor','Email fixture','Isolated SQL test',6000);
insert into public.tutor_subjects(tutor_id,subject_id)
values('94000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001');
insert into public.availability_rules(tutor_id,weekday,local_start,local_end,timezone,valid_from)
select '94000000-0000-4000-8000-000000000001',n,'08:00','20:00','UTC',current_date from generate_series(0,6) n;
update public.tutor_profiles set publication_state='published' where id='94000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","session_id":"92000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select public.create_booking_with_notes('94000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001',
  date_trunc('day',now())+interval '2 days 10 hours',date_trunc('day',now())+interval '2 days 11 hours','virtual','booking-email-test',
  '{"privateNote":"EMAIL_PRIVATE_CANARY","learningGoal":"EMAIL_GOAL_CANARY","topics":[],"questions":null,"shareWithTutor":false}');
-- Retrying the same request must not create another booking/event/email.
select public.create_booking('94000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001',
  date_trunc('day',now())+interval '2 days 10 hours',date_trunc('day',now())+interval '2 days 11 hours','virtual','booking-email-test');
reset role;
create temporary table email_intents as select * from private.notification_outbox
where booking_id=(select id from public.bookings where request_key='booking-email-test');
grant select on email_intents to authenticated,service_role;
select pg_temp.check_booking_email((select count(*)=3 and count(distinct recipient_id)=3 from email_intents),
  'booking email: student, tutor and eligible admin; dual-role deduplication and idempotent request');
select pg_temp.check_booking_email((select bool_and(title='New tutoring reservation' and body like '%Student: Booking email 1%'
  and body like '%Tutor: Booking email tutor%' and body like '%Duration: 60 minutes%' and body like '%Session price: USD 60.00%'
  and body like '%Status at this event: payment pending%' and body like '%Hold expires:%'
  and body like '%no charge was made%' and body not like '%EMAIL_PRIVATE_CANARY%' and body not like '%EMAIL_GOAL_CANARY%') from email_intents),
  'booking email: factual price, participants, duration, status and hold without private learning notes');
select pg_temp.check_booking_email((select body like '%America/New_York%' and body like '%UTC:%'
  and target_path='/bookings/'||booking_id from email_intents where recipient_id='91000000-0000-4000-8000-000000000001'),
  'booking email: recipient time zone and canonical UTC with participant booking link');
select pg_temp.check_booking_email((select target_path='/admin/operations' from email_intents
  where recipient_id='91000000-0000-4000-8000-000000000003'),
  'booking email: administrator link respects participant-only workspace');
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
create temporary table claimed_email_intents as select * from public.claim_booking_notification_outbox((select booking_id from email_intents limit 1));
reset role;
select pg_temp.check_booking_email((select count(*)=3 and bool_and(email_enabled and recipient_email like 'booking-email-%@example.invalid')
  from claimed_email_intents where id in(select id from email_intents)),
  'booking email: worker resolves each registered email and required email preference');
select pg_temp.check_booking_email((select count(*)=3 from public.notifications where outbox_id in(select id from email_intents)),
  'booking email: recipient feed persists before external provider acknowledgement');
select pg_temp.check_booking_email(not has_function_privilege('authenticated','public.claim_booking_notification_outbox(uuid)','execute')
  and not has_function_privilege('anon','public.claim_booking_notification_outbox(uuid)','execute'),
  'booking email: immediate dispatch RPC is restricted to the service role');
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000006","session_id":"92000000-0000-4000-8000-000000000006","role":"authenticated"}',true);
select pg_temp.check_booking_email((select count(*)=0 from public.notifications where outbox_id in(select id from email_intents)),
  'booking email: unrelated account cannot read recipient details');
reset role;
set local role authenticated;
select set_config('request.jwt.claims','{"sub":"91000000-0000-4000-8000-000000000001","session_id":"92000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select public.cancel_booking((select booking_id from email_intents limit 1),'Isolated email test cancellation');
reset role;
select pg_temp.check_booking_email((select count(*)=5 from private.notification_outbox
  where booking_id=(select booking_id from email_intents limit 1)),
  'booking email: later cancellation notifies two participants without another admin broadcast');
savepoint email_rollback;
set local role authenticated;
select public.create_booking('94000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001',
  date_trunc('day',now())+interval '3 days 10 hours',date_trunc('day',now())+interval '3 days 11 hours','virtual','booking-email-rollback');
reset role;
rollback to savepoint email_rollback;
select pg_temp.check_booking_email((select count(*)=5 from private.notification_outbox
  where recipient_id::text like '91000000-%') and not exists(select 1 from public.bookings where request_key='booking-email-rollback'),
  'booking email: rollback removes booking and all associated email intents atomically');
rollback;
