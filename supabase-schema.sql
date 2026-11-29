-- حيّنا: بلاغات الحي (Supabase)
-- الجدول للقراءة العامة بس. الكتابة بتعدّي من دالتين بيتحقق جواهم من المدخلات.
create table if not exists public.hayyena_reports (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('hole','lamp','garbage','water','walk','other')),
  descr text not null check (char_length(descr) between 3 and 500),
  hood text not null check (char_length(hood) between 1 and 60),
  place text not null check (char_length(place) between 2 and 120),
  photo text check (photo is null or (photo like 'data:image/jpeg;base64,%' and char_length(photo) <= 300000)),
  lat double precision check (lat is null or lat between -90 and 90),
  lon double precision check (lon is null or lon between -180 and 180),
  status text not null default 'new' check (status in ('new','sent','done')),
  likes integer not null default 1 check (likes >= 0),
  created_at timestamptz not null default now()
);
create index if not exists hayyena_reports_created on public.hayyena_reports (created_at desc);

alter table public.hayyena_reports enable row level security;
drop policy if exists hayyena_read on public.hayyena_reports;
create policy hayyena_read on public.hayyena_reports for select to anon, authenticated using (true);

create or replace function public.submit_hayyena_report(
  p_type text, p_desc text, p_hood text, p_place text,
  p_photo text default null, p_lat double precision default null, p_lon double precision default null
) returns public.hayyena_reports
language plpgsql security definer set search_path = public as $$
declare r public.hayyena_reports;
begin
  insert into public.hayyena_reports (type, descr, hood, place, photo, lat, lon)
  values (p_type, btrim(p_desc), btrim(p_hood), btrim(p_place), p_photo, p_lat, p_lon)
  returning * into r;
  return r;
end $$;

create or replace function public.like_hayyena_report(p_id uuid) returns integer
language sql security definer set search_path = public as $$
  update public.hayyena_reports set likes = likes + 1 where id = p_id returning likes;
$$;

revoke all on function public.submit_hayyena_report(text,text,text,text,text,double precision,double precision) from public;
revoke all on function public.like_hayyena_report(uuid) from public;
grant execute on function public.submit_hayyena_report(text,text,text,text,text,double precision,double precision) to anon, authenticated;
grant execute on function public.like_hayyena_report(uuid) to anon, authenticated;

grant select on public.hayyena_reports to anon, authenticated;
