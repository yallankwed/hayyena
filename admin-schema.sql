-- حيّنا: صلاحيات الأدمن (بنستخدم نفس جدول profiles بتاع قطرة: role = 'admin')
create or replace function public.is_hayyena_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.set_hayyena_status(p_id uuid, p_status text) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_hayyena_admin() then raise exception 'forbidden'; end if;
  if p_status not in ('new','sent','done') then raise exception 'bad_status'; end if;
  update public.hayyena_reports set status = p_status where id = p_id;
  return p_status;
end $$;

create or replace function public.delete_hayyena_report(p_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_hayyena_admin() then raise exception 'forbidden'; end if;
  delete from public.hayyena_likes where report_id = p_id;
  delete from public.hayyena_reports where id = p_id;
  return true;
end $$;

revoke all on function public.is_hayyena_admin() from public;
revoke all on function public.set_hayyena_status(uuid,text) from public;
revoke all on function public.delete_hayyena_report(uuid) from public;
grant execute on function public.is_hayyena_admin() to authenticated;
grant execute on function public.set_hayyena_status(uuid,text) to authenticated;
grant execute on function public.delete_hayyena_report(uuid) to authenticated;
