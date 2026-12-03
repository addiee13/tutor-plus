begin;

-- Fast-path dispatch claims only this reservation's event notices. The scheduled worker handles retries/backlog.
create function public.claim_booking_notification_outbox(p_booking uuid)
returns table(id uuid,recipient_email text,category text,title text,body text,target_path text,email_enabled boolean)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Not authorized' using errcode='42501'; end if;
  update private.notification_outbox as notices set state='failed',email_state='failed',updated_at=statement_timestamp()
    where notices.booking_id=p_booking and notices.state='processing'
      and notices.updated_at<statement_timestamp()-interval '5 minutes' and notices.attempt_count>=5;
  return query with candidates as (
    select notices.id from private.notification_outbox as notices
    where notices.booking_id=p_booking and notices.category='booking' and notices.reminder_offset_minutes is null
      and (notices.state='pending' or (notices.state='processing' and notices.updated_at<statement_timestamp()-interval '5 minutes'))
      and notices.scheduled_at<=statement_timestamp() and notices.next_attempt_at<=statement_timestamp()
      and notices.attempt_count<5
      and exists(select 1 from public.profiles as profiles join auth.users as users on users.id=profiles.id
        where profiles.id=notices.recipient_id and profiles.status='active' and users.email_confirmed_at is not null
          and nullif(btrim(users.email),'') is not null)
    order by notices.scheduled_at,notices.id for update skip locked limit 50
  ), claimed as (
    update private.notification_outbox as notices set state='processing',attempt_count=notices.attempt_count+1,
      updated_at=statement_timestamp() from candidates where notices.id=candidates.id returning notices.*
  ), inserted_feed as (
    insert into public.notifications(outbox_id,recipient_id,category,title,body,target_path,delivery_state)
      select claimed.id,claimed.recipient_id,claimed.category,claimed.title,claimed.body,claimed.target_path,claimed.email_state from claimed
      on conflict(outbox_id) do nothing returning outbox_id
  )
  select claimed.id,users.email::text,claimed.category,claimed.title,claimed.body,claimed.target_path,true
  from claimed join auth.users as users on users.id=claimed.recipient_id;
end;
$$;
revoke all on function public.claim_booking_notification_outbox(uuid) from public,anon,authenticated,service_role;
grant execute on function public.claim_booking_notification_outbox(uuid) to service_role;

commit;
