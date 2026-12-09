-- Push notifications: a new chat message, someone saying Interested, and a match.
--
-- How a notification travels:
--   1. A trigger on messages or interests decides who should hear about it. Nobody is told if
--      either side has blocked the other, if they switched that kind off, or if they have no phone
--      registered. The text names the sender by first name only, never the message itself, so
--      nothing private shows on a locked screen.
--   2. It is written to push_outbox, which only the server can read.
--   3. pg_net asks the send-push Edge Function to send that one row. The request carries only the
--      row's id, so it needs no secret: calling the function yourself can only deliver a
--      notification that was already waiting, once.
--   4. send-push sends it through Expo's push service to every phone the person registered, and
--      forgets phones Expo says are gone.

create extension if not exists pg_net;

-- Phones that can get notifications: one row per person and phone ------------------------------
-- The token comes from Expo on the phone. Signing out or deleting the account removes it.
create table push_tokens (
  token text primary key check (token ~ '^Expo(nent)?PushToken\[[A-Za-z0-9_-]{10,200}\]$'),
  profile_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now()
);
create index push_tokens_profile on push_tokens (profile_id);

alter table push_tokens enable row level security;
create policy push_tokens_own on push_tokens for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
grant select, delete on push_tokens to authenticated;
grant insert (token, profile_id, platform) on push_tokens to authenticated;
grant update (platform, updated_at) on push_tokens to authenticated;

-- Saves this phone for the signed-in person. If someone else used this phone before and didn't
-- sign out, the phone moves to the new person, so it never gets the previous person's notifications.
create function save_push_token(push_token text, device_platform text) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  insert into push_tokens (token, profile_id, platform) values (push_token, me, device_platform)
  on conflict (token) do update set profile_id = me, platform = excluded.platform, updated_at = now();
end;
$$;
revoke all on function save_push_token(text, text) from public, anon;
grant execute on function save_push_token(text, text) to authenticated;

-- On/off for each kind of notification ---------------------------------------------------------
-- No row means everything is on.
create table notification_settings (
  profile_id uuid primary key references auth.users (id) on delete cascade,
  messages boolean not null default true,
  likes boolean not null default true,
  matches boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table notification_settings enable row level security;
create policy notification_settings_own on notification_settings for all to authenticated
  using (profile_id = auth.uid()) with check (profile_id = auth.uid());
grant select on notification_settings to authenticated;
grant insert (profile_id, messages, likes, matches) on notification_settings to authenticated;
-- profile_id is in the update list so the app can save with one upsert; the policy keeps it your own.
grant update (profile_id, messages, likes, matches, updated_at) on notification_settings to authenticated;

-- Notifications waiting to go out (server only: no policies and no grants for the app) ----------
create table push_outbox (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references auth.users (id) on delete cascade,
  about_id uuid references auth.users (id) on delete cascade,   -- who it is about (the sender)
  kind text not null check (kind in ('message', 'like', 'match')),
  title text not null,
  body text not null,
  path text not null,                                            -- the screen a tap opens
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index push_outbox_recent on push_outbox (recipient_id, about_id, kind, created_at);
create index push_outbox_created on push_outbox (created_at);
alter table push_outbox enable row level security;

create function wants_push(uid uuid, push_kind text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select case push_kind when 'message' then s.messages when 'like' then s.likes when 'match' then s.matches end
     from notification_settings s where s.profile_id = uid),
    true);
$$;

-- Queues one notification, unless it shouldn't be sent. Called only by the triggers below.
create function queue_push(recipient uuid, sender uuid, push_kind text, push_title text, push_body text, push_path text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if recipient is null or sender is null or recipient = sender then
    return;
  end if;
  if is_blocked_between(recipient, sender) or not wants_push(recipient, push_kind) then
    return;
  end if;
  if not exists (select 1 from push_tokens t where t.profile_id = recipient) then
    return;
  end if;
  -- Saying Interested, Skip, Interested again doesn't send the same news twice in a week.
  if push_kind in ('like', 'match') and exists (
    select 1 from push_outbox o
    where o.recipient_id = recipient and o.about_id = sender and o.kind = push_kind
      and o.created_at > now() - interval '7 days'
  ) then
    return;
  end if;
  insert into push_outbox (recipient_id, about_id, kind, title, body, path)
  values (recipient, sender, push_kind, push_title, push_body, push_path);
  -- Keep the outbox small: sent notifications are only needed for that one-week check.
  delete from push_outbox where created_at < now() - interval '8 days';
end;
$$;

-- A new message goes to everyone else who has joined the chat and not left it.
-- Messages hidden by the deposit rule aren't announced (the other person can't see them).
create function push_on_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  sender_name text;
  group_chat boolean;
  member uuid;
begin
  if new.hidden or new.sender_id is null then
    return null;
  end if;
  select first_name into sender_name from profiles where id = new.sender_id;
  select is_group into group_chat from chats where id = new.chat_id;
  for member in
    select m.profile_id from chat_members m
    where m.chat_id = new.chat_id and m.profile_id <> new.sender_id
      and m.accepted_at is not null and m.left_at is null
  loop
    if group_chat then
      perform queue_push(member, new.sender_id, 'message', 'Group chat',
        coalesce(sender_name, 'Someone') || ' sent a message to your group.', '/group/' || new.chat_id);
    else
      perform queue_push(member, new.sender_id, 'message', 'New message',
        coalesce(sender_name, 'Someone') || ' sent you a message.', '/chat/' || new.sender_id);
    end if;
  end loop;
  return null;
end;
$$;

create trigger messages_push after insert on messages
  for each row execute function push_on_message();

-- Saying Interested tells the other person. If they had already said it, it's a match: both hear.
create function push_on_interest() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  from_name text;
  to_name text;
begin
  if new.status <> 'interested' or (tg_op = 'UPDATE' and old.status = 'interested') then
    return null;
  end if;
  select first_name into from_name from profiles where id = new.from_id;
  select first_name into to_name from profiles where id = new.to_id;
  if exists (select 1 from interests i
             where i.from_id = new.to_id and i.to_id = new.from_id and i.status = 'interested') then
    perform queue_push(new.to_id, new.from_id, 'match', 'It’s a match!',
      'You and ' || coalesce(from_name, 'someone') || ' both said Interested.', '/profile/' || new.from_id);
    perform queue_push(new.from_id, new.to_id, 'match', 'It’s a match!',
      'You and ' || coalesce(to_name, 'someone') || ' both said Interested.', '/profile/' || new.to_id);
  else
    perform queue_push(new.to_id, new.from_id, 'like', 'Someone’s interested',
      coalesce(from_name, 'Someone') || ' said Interested in you. Take a look.', '/profile/' || new.from_id);
  end if;
  return null;
end;
$$;

create trigger interests_push after insert or update of status on interests
  for each row execute function push_on_interest();

-- Each queued notification asks send-push to deliver it. pg_net sends the request only once this
-- transaction has committed, so the function always finds the row.
create function push_outbox_send() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://kohrxadgwrgdwtzfpcxo.supabase.co/functions/v1/send-push',
    body := jsonb_build_object('id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
  return null;
end;
$$;

create trigger push_outbox_send after insert on push_outbox
  for each row execute function push_outbox_send();

-- These run only inside the triggers, never from the app.
revoke all on function wants_push(uuid, text), queue_push(uuid, uuid, text, text, text, text),
  push_on_message(), push_on_interest(), push_outbox_send() from public, anon, authenticated;
