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

-- ===== الحماية من السبام =====
create table if not exists public.hayyena_hits (
  id bigserial primary key,
  ip text not null,
  device text,
  kind text not null,
  created_at timestamptz not null default now()
);
alter table public.hayyena_hits add column if not exists device text;
create index if not exists hayyena_hits_lookup on public.hayyena_hits (ip, kind, created_at);
create index if not exists hayyena_hits_device on public.hayyena_hits (device, kind, created_at);
create table if not exists public.hayyena_likes (
  report_id uuid not null references public.hayyena_reports(id) on delete cascade,
  ip text not null,
  created_at timestamptz not null default now(),
  primary key (report_id, ip)
);
alter table public.hayyena_hits enable row level security;
alter table public.hayyena_likes enable row level security;
revoke all on public.hayyena_hits from anon, authenticated, public;
revoke all on public.hayyena_likes from anon, authenticated, public;

create or replace function public.hayyena_ip() returns text
language plpgsql stable set search_path = public as $$
declare h json;
begin
  h := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  return md5('hy-v1:' || coalesce(h->>'cf-connecting-ip', h->>'x-real-ip', split_part(coalesce(h->>'x-forwarded-for',''), ',', 1), 'unknown'));
end $$;

drop function if exists public.submit_hayyena_report(text,text,text,text,text,double precision,double precision);
drop function if exists public.submit_hayyena_report(text,text,text,text,text,double precision,double precision,text,integer);
drop function if exists public.like_hayyena_report(uuid);
create or replace function public.submit_hayyena_report(
  p_type text, p_desc text, p_hood text, p_place text,
  p_photo text default null, p_lat double precision default null, p_lon double precision default null,
  p_hp text default null, p_ms integer default 0, p_device text default null
) returns public.hayyena_reports
language plpgsql security definer set search_path = public as $$
declare r public.hayyena_reports; v_ip text := public.hayyena_ip(); v_desc text := btrim(p_desc);
        v_dev text := case when p_device ~ '^[A-Za-z0-9-]{16,64}$' then md5('hy-dev:' || p_device) else null end;
begin
  if coalesce(p_hp, '') <> '' then raise exception 'blocked'; end if;
  if coalesce(p_ms, 0) < 3000 then raise exception 'too_fast'; end if;
  if (length(v_desc) - length(replace(lower(v_desc), 'http', ''))) / 4 > 1 or lower(p_place) like '%http%' then
    raise exception 'no_links';
  end if;
  delete from public.hayyena_hits where created_at < now() - interval '2 days';
  -- حد الجهاز: 3 في الساعة (والطلب من غير توكن جهاز بيتحسب على العنوان بحد أقل)
  if v_dev is not null and (select count(*) from public.hayyena_hits where device = v_dev and kind = 'report' and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'rate_limited';
  end if;
  if v_dev is null and (select count(*) from public.hayyena_hits where ip = v_ip and device is null and kind = 'report' and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'rate_limited';
  end if;
  -- حد العنوان: 10 في الساعة و30 في اليوم (عشان شبكات الموبايل المشتركة)
  if (select count(*) from public.hayyena_hits where ip = v_ip and kind = 'report' and created_at > now() - interval '1 hour') >= 10
     or (select count(*) from public.hayyena_hits where ip = v_ip and kind = 'report' and created_at > now() - interval '1 day') >= 30 then
    raise exception 'rate_limited';
  end if;
  if (select count(*) from public.hayyena_hits where kind = 'report' and created_at > now() - interval '1 hour') >= 200 then
    raise exception 'busy';
  end if;
  if exists (select 1 from public.hayyena_reports where descr = v_desc and created_at > now() - interval '1 day') then
    raise exception 'duplicate';
  end if;
  insert into public.hayyena_hits (ip, device, kind) values (v_ip, v_dev, 'report');
  insert into public.hayyena_reports (type, descr, hood, place, photo, lat, lon)
  values (p_type, v_desc, btrim(p_hood), btrim(p_place), p_photo, p_lat, p_lon)
  returning * into r;
  return r;
end $$;

-- اللايك: بيتسجل على الجهاز لو فيه توكن، وإلا على العنوان
create or replace function public.like_hayyena_report(p_id uuid, p_device text default null) returns integer
language plpgsql security definer set search_path = public as $$
declare v_ip text := public.hayyena_ip(); n integer;
        v_dev text := case when p_device ~ '^[A-Za-z0-9-]{16,64}$' then md5('hy-dev:' || p_device) else null end;
        v_key text;
begin
  v_key := coalesce(v_dev, v_ip);
  if (select count(*) from public.hayyena_hits where ip = v_ip and kind = 'like' and created_at > now() - interval '1 hour') >= 150
     or (select count(*) from public.hayyena_hits where device = v_key and kind = 'like' and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'rate_limited';
  end if;
  insert into public.hayyena_hits (ip, device, kind) values (v_ip, v_key, 'like');
  insert into public.hayyena_likes (report_id, ip) values (p_id, v_key) on conflict do nothing;
  if found then
    update public.hayyena_reports set likes = likes + 1 where id = p_id returning likes into n;
  else
    select likes into n from public.hayyena_reports where id = p_id;
  end if;
  return n;
end $$;

revoke all on function public.submit_hayyena_report(text,text,text,text,text,double precision,double precision,text,integer,text) from public;
revoke all on function public.like_hayyena_report(uuid,text) from public;
grant execute on function public.submit_hayyena_report(text,text,text,text,text,double precision,double precision,text,integer,text) to anon, authenticated;
grant execute on function public.like_hayyena_report(uuid,text) to anon, authenticated;
