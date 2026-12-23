-- Deja todo como estaba antes de seguridad_v1_0
begin;
do $$ declare p record; begin
  for p in select tablename, policyname from pg_policies
           where schemaname='public' and cmd<>'SELECT' and tablename<>'cnat_users' and roles='{service_role}' loop
    execute format('alter policy %I on public.%I to public', p.policyname, p.tablename);
  end loop;
end $$;
do $$ declare t record; begin
  for t in select c.relname from pg_class c where c.relnamespace='public'::regnamespace and c.relkind in ('r','v') and c.relname not like 'telegram_%' loop
    execute format('grant insert, update, delete, truncate, references, trigger on public.%I to anon, authenticated', t.relname);
  end loop;
end $$;
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated;
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer as $f$
begin
  insert into public.cnat_users (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.email), coalesce(new.raw_user_meta_data->>'role', 'operador'));
  return new;
end $f$;
alter function public.handle_new_user() reset search_path;
grant execute on function public.handle_new_user() to public, anon, authenticated;
commit;
