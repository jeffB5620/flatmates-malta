-- FOR TESTING ONLY: makes a test person (an @flatmates.test account) answer in your most
-- recent chat with one of them, so you can watch a message arrive live in the app.
-- Open that chat in the app first, then paste this into the Supabase SQL Editor and press Run.

insert into messages (chat_id, sender_id, body)
select m.chat_id, m.profile_id, 'Hi! Thanks for the message. When would suit you to come and see the room?'
from chat_members m
join auth.users u on u.id = m.profile_id and u.email like '%@flatmates.test'
join chats c on c.id = m.chat_id
order by c.created_at desc
limit 1
returning (select first_name from profiles where id = sender_id) as sent_by, body;
