-- FOR TESTING ONLY: makes the test person (an @flatmates.test account) you most recently said
-- Interested to say Interested back, so it becomes a match and you get the match notification.
-- In the app, say Interested to a test person who hasn't said it to you yet, lock your iPhone,
-- then paste this into the Supabase SQL Editor and press Run.
-- The same match notification isn't sent twice within a week, so use a different person each time.

insert into interests (from_id, to_id, status)
select i.to_id, i.from_id, 'interested'
from interests i
join auth.users t on t.id = i.to_id and t.email like '%@flatmates.test'
join auth.users me on me.id = i.from_id and me.email not like '%@flatmates.test'
where i.status = 'interested'
  and not exists (select 1 from interests b where b.from_id = i.to_id and b.to_id = i.from_id and b.status = 'interested')
order by i.created_at desc
limit 1
on conflict (from_id, to_id) do update set status = 'interested'
returning (select first_name from profiles where id = from_id) as now_matched_with;
