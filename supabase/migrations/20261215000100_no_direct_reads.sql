-- The browser never reads these tables itself: the API is where each viewer gets only what they may see.
-- With a direct grant, a cleaner who had only been offered a job could read the customer's street and
-- note through the database's REST endpoint, past the server's redaction; a blocked user kept reading too.
-- Rollback: grant select on public.bookings, public.messages, public.addresses to authenticated;
revoke select on public.bookings, public.messages, public.addresses from authenticated;
