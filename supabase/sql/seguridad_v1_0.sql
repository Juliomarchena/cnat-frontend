-- seguridad_v1_0 · OceanWatch: solo el servidor escribe en la base de datos. MICROHELP © 2026
-- No borra tablas, datos ni políticas: cada política de escritura «Service …» estaba abierta a cualquiera
-- y pasa a valer solo para el servidor (service_role). La lectura no cambia.
begin;
do $$ declare p record; begin
  for p in select tablename, policyname from pg_policies
           where schemaname='public' and cmd<>'SELECT' and tablename<>'cnat_users' and 'public'=any(roles) loop
    execute format('alter policy %I on public.%I to service_role', p.policyname, p.tablename);
  end loop;
end $$;
-- Segunda cerradura: los permisos de escritura del navegador
revoke insert, update, delete, truncate, references, trigger on all tables in schema public from anon, authenticated;
grant update on public.cnat_users to authenticated;           -- la pestaña USUARIOS; su política solo deja al administrador
alter default privileges for role postgres in schema public
  revoke insert, update, delete, truncate, references, trigger on tables from anon, authenticated;
-- Quien se registre ya no elige su rol: entra como solo lectura e inactivo (sin IA) hasta que el administrador lo active en USUARIOS
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $f$
begin
  insert into public.cnat_users (id, email, full_name, role, active)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', new.email), 'readonly', false);
  return new;
end $f$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
commit;
