-- Public bucket for generated IOU card images. Only the favor-card Edge Function (service role) writes.
insert into storage.buckets (id, name, public)
values ('cards', 'cards', true)
on conflict (id) do nothing;
