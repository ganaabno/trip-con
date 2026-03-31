alter table public.tours enable row level security;
alter table public.destinations enable row level security;
alter table public.app_users enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;
alter table public.search_events enable row level security;
alter table public.booking_events enable row level security;
alter table public.tour_click_events enable row level security;

drop policy if exists "Public tours are readable" on public.tours;
create policy "Public tours are readable"
on public.tours
for select
using (true);

drop policy if exists "Public destinations are readable" on public.destinations;
create policy "Public destinations are readable"
on public.destinations
for select
using (true);

drop policy if exists "Public chat sessions are writable" on public.chat_sessions;
create policy "Public chat sessions are writable"
on public.chat_sessions
for all
using (true)
with check (true);

drop policy if exists "Public chat messages are writable" on public.chat_messages;
create policy "Public chat messages are writable"
on public.chat_messages
for all
using (true)
with check (true);

drop policy if exists "Public search events are writable" on public.search_events;
create policy "Public search events are writable"
on public.search_events
for all
using (true)
with check (true);

drop policy if exists "Public booking events are writable" on public.booking_events;
create policy "Public booking events are writable"
on public.booking_events
for all
using (true)
with check (true);

drop policy if exists "Public click events are writable" on public.tour_click_events;
create policy "Public click events are writable"
on public.tour_click_events
for all
using (true)
with check (true);
