begin;

-- Booking events and recipient intents commit together. Provider calls remain in the retryable worker.
create function private.enqueue_booking_event_notices(p_event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  booking public.bookings;
  event public.booking_events;
  notice_id uuid;
  tutor_user uuid;
  student_name text;
  tutor_name text;
  subject_name text;
  recipient record;
  notice_body text;
begin
  select * into strict event from public.booking_events where id=p_event;
  select * into strict booking from public.bookings where id=event.booking_id;
  select user_id,public_display_name into tutor_user,tutor_name from public.tutor_profiles where id=booking.tutor_id;
  select display_name into student_name from public.profiles where id=booking.student_id;
  select name into subject_name from public.subjects where id=booking.subject_id;

  for recipient in
    select profiles.id,profiles.timezone,
      profiles.id in (booking.student_id,tutor_user) as participant
    from public.profiles as profiles
    join auth.users as users on users.id=profiles.id
    where profiles.status='active' and users.email_confirmed_at is not null
      and nullif(btrim(users.email),'') is not null
      and (profiles.id in (booking.student_id,tutor_user)
        or (event.event_type='booking.created' and exists(
          select 1 from public.user_roles as roles where roles.user_id=profiles.id and roles.role='administrator'
        )))
  loop
    notice_body:=concat_ws(E'\n',
      case when event.event_type='booking.created' then 'A new tutoring reservation was created.' else 'Your tutoring booking has an update.' end,
      'Booking reference: '||booking.id,
      'Student: '||student_name,
      'Tutor: '||tutor_name,
      'Subject: '||subject_name,
      'Starts: '||to_char(booking.starts_at at time zone recipient.timezone,'YYYY-MM-DD HH24:MI')||' ('||recipient.timezone||')',
      'Ends: '||to_char(booking.ends_at at time zone recipient.timezone,'YYYY-MM-DD HH24:MI')||' ('||recipient.timezone||')',
      'UTC: '||to_char(booking.starts_at at time zone 'UTC','YYYY-MM-DD HH24:MI')||' to '||to_char(booking.ends_at at time zone 'UTC','YYYY-MM-DD HH24:MI'),
      'Duration: '||round(extract(epoch from booking.ends_at-booking.starts_at)/60)||' minutes',
      'Format: '||case when booking.mode='virtual' then 'Virtual' else 'In person' end,
      'Session price: '||booking.currency||' '||to_char(booking.price_minor::numeric/100,'FM999999999999999990.00'),
      'Status at this event: '||replace(event.to_state,'_',' '),
      case when event.to_state='payment_pending' then
        'This is an unpaid reservation, not a confirmed lesson. Payments are not implemented; no charge was made.' end,
      case when event.to_state='payment_pending' then
        'Hold expires: '||to_char(booking.hold_expires_at at time zone recipient.timezone,'YYYY-MM-DD HH24:MI')||' ('||recipient.timezone||')' end,
      'Event recorded: '||to_char(event.created_at at time zone 'UTC','YYYY-MM-DD HH24:MI')||' UTC. Check TutorPlus for the current status.'
    );
    notice_id:=private.enqueue_notification('booking-event:'||event.id||':'||recipient.id,recipient.id,'booking',
      case when event.event_type='booking.created' then 'New tutoring reservation' else 'Booking update' end,
      notice_body,
      case when recipient.participant then '/bookings/'||booking.id else '/admin/operations' end,
      statement_timestamp(),booking.id,event.booking_version);
    -- A recovery run may enrich an old, never-attempted intent without duplicating email.
    update private.notification_outbox set title=case when event.event_type='booking.created' then 'New tutoring reservation' else 'Booking update' end,
      body=notice_body,target_path=case when recipient.participant then '/bookings/'||booking.id else '/admin/operations' end
      where id=notice_id and state='pending' and attempt_count=0;
  end loop;

  if event.to_state='completed' then
    perform private.enqueue_notification('review-prompt:'||event.booking_id||':'||booking.student_id,booking.student_id,'review',
      'Share session feedback','A completed tutoring session is ready for your review.','/reviews');
  end if;
  return;
end;
$$;
create or replace function private.on_booking_event_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.enqueue_booking_event_notices(new.id);
  return new;
end;
$$;
revoke all on function private.enqueue_booking_event_notices(uuid),private.on_booking_event_notice() from public,anon,authenticated,service_role;

commit;
