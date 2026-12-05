-- Where a favor happened, for the kindness map. Filled by the locate-favors Edge Function.
alter table public.favors add column if not exists place text;
alter table public.favors add column if not exists lat double precision;
alter table public.favors add column if not exists lng double precision;
