-- =====================================================================
-- OceanWatch / CNAT · nivel_mar_comparado()  · versión 1.0 (26/11/2026)
-- MICROHELP © 2026
--
-- Compara el nivel del mar de las últimas 24 horas de cada estación
-- mareográfica peruana con lo habitual en esa misma estación.
--
--   · Lo habitual  = todas las horas registradas entre hace 365 días y
--                    hace 30 días (así el evento en curso no se mezcla
--                    con la referencia).
--   · anomalia_m   = promedio de las últimas 24 h − promedio habitual.
--                    Mide cuánto está "crecido" el mar.
--   · pleamar_24h  = la hora más alta de las últimas 24 h (se usa la
--                    mediana de cada hora, para que un pico suelto del
--                    sensor no la falsee).
--   · p99_hab      = percentil 99 habitual: el nivel que el mar solo
--                    superaba el 1 % de las horas.
--   · exceso_m     = pleamar_24h − p99_hab. Positivo = marea alta fuera
--                    de lo habitual.
--   · estado       = criterio de la pantalla (no es un aviso oficial):
--       SIN DATOS       menos de 6 horas con datos en las últimas 24 h
--       REVISAR SENSOR  la anomalía supera 60 cm (cambio de referencia
--                       del sensor más probable que un cambio real)
--       MUY ELEVADO     anomalía ≥ 20 cm y exceso > 20 cm
--       ELEVADO         anomalía ≥ 10 cm o exceso > 0
--       NORMAL          en cualquier otro caso
--
-- Solo lectura. SECURITY INVOKER: respeta la política de sea_level_hourly
-- (lectura para usuarios autenticados). No modifica ninguna tabla.
-- =====================================================================

create or replace function public.nivel_mar_comparado()
returns table (
  code text, name text, lat double precision, lon double precision,
  sensor text, horas_24h integer, ultima_hora timestamptz,
  media_24h numeric, media_7d numeric, media_hab numeric, anomalia_m numeric,
  pleamar_24h numeric, bajamar_24h numeric, p99_hab numeric, exceso_m numeric,
  horas_hab integer, hab_desde timestamptz, estado text
)
language sql
stable
security invoker
set search_path = public
as $$
with est as (
  select s.code, s.name, s.lat, s.lon
  from sea_level_stations s
  where s.country ilike 'per%' and s.name not ilike '%DART%'
), horas as (
  select h.station_code, h.sensor, h.hour_start,
         percentile_cont(0.5) within group (order by u.v) as mediana_h,
         avg(u.v) as media_h
  from sea_level_hourly h
  join est e on e.code = h.station_code
  cross join lateral unnest(h.values_m) u(v)
  where h.hour_start > now() - interval '365 days'
    and u.v is not null and u.v between -50 and 50
  group by 1, 2, 3
  having count(*) >= 10
), sensor_ok as (
  select distinct on (station_code) station_code, sensor
  from horas
  where hour_start > now() - interval '24 hours'
  group by station_code, sensor
  order by station_code, count(*) desc
), r as (
  select h.station_code, h.sensor,
    count(*) filter (where h.hour_start > now() - interval '24 hours') as horas_24h,
    max(h.hour_start) as ultima_hora,
    avg(h.media_h) filter (where h.hour_start > now() - interval '24 hours') as media_24h,
    avg(h.media_h) filter (where h.hour_start between now() - interval '7 days' and now() - interval '24 hours') as media_7d,
    avg(h.media_h) filter (where h.hour_start < now() - interval '30 days') as media_hab,
    max(h.mediana_h) filter (where h.hour_start > now() - interval '24 hours') as pleamar_24h,
    min(h.mediana_h) filter (where h.hour_start > now() - interval '24 hours') as bajamar_24h,
    percentile_cont(0.99) within group (order by h.mediana_h)
      filter (where h.hour_start < now() - interval '30 days') as p99_hab,
    count(*) filter (where h.hour_start < now() - interval '30 days') as horas_hab,
    min(h.hour_start) filter (where h.hour_start < now() - interval '30 days') as hab_desde
  from horas h
  join sensor_ok s using (station_code, sensor)
  group by 1, 2
), f as (
  select e.code, e.name, e.lat, e.lon, r.sensor,
    r.horas_24h::int as horas_24h, r.ultima_hora,
    round(r.media_24h::numeric, 3) as media_24h,
    round(r.media_7d::numeric, 3)  as media_7d,
    round(r.media_hab::numeric, 3) as media_hab,
    round((r.media_24h - r.media_hab)::numeric, 3) as anomalia_m,
    round(r.pleamar_24h::numeric, 3) as pleamar_24h,
    round(r.bajamar_24h::numeric, 3) as bajamar_24h,
    round(r.p99_hab::numeric, 3) as p99_hab,
    round((r.pleamar_24h - r.p99_hab)::numeric, 3) as exceso_m,
    r.horas_hab::int as horas_hab, r.hab_desde
  from est e
  left join r on r.station_code = e.code
)
select f.*,
  case
    when f.horas_24h is null or f.horas_24h < 6 or f.media_hab is null then 'SIN DATOS'
    when abs(f.anomalia_m) > 0.60                                       then 'REVISAR SENSOR'
    when f.anomalia_m >= 0.20 and f.exceso_m > 0.20                     then 'MUY ELEVADO'
    when f.anomalia_m >= 0.10 or f.exceso_m > 0                         then 'ELEVADO'
    else 'NORMAL'
  end as estado
from f
order by f.lat desc;
$$;

revoke all on function public.nivel_mar_comparado() from public, anon;
grant execute on function public.nivel_mar_comparado() to authenticated;

comment on function public.nivel_mar_comparado() is
  'OceanWatch v1.0 — nivel del mar últimas 24 h vs. lo habitual por estación peruana (solo lectura).';
