// VIGIA - Asistente de OceanWatch
// Edge Function v5 — suma los reportes del IGP, busca los sismos del Perú aparte y usa la hora de Lima
// v4: exige sesión iniciada de un usuario activo
// MICROHELP © 2026
//
// v3: Prompt jerárquico — sismos locales/cercanos al Perú en PRIMERA PLANA
// Misma lógica de proximidad que ModuloARIA.jsx

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ─── Solo responde a quien inició sesión en OceanWatch y sigue activo ───
async function usuarioActivo(req: Request): Promise<boolean> {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data, error } = await admin.auth.getUser(token);      // la clave pública del sitio no pasa: no es una sesión
  if (error || !data?.user) return false;
  const { data: perfil } = await admin.from("cnat_users").select("active").eq("id", data.user.id).maybeSingle();
  return perfil?.active === true;
}
const sinAcceso = () => new Response(
  JSON.stringify({ error: "Tu sesión terminó o no tienes acceso. Vuelve a entrar a OceanWatch." }),
  { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
);

// ─── Distancia aproximada en km entre dos puntos ───
function distanciaKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ─── Centro del Perú ───
const PERU_CENTER = { lat: -9.19, lon: -75.01 };
const PERU_BBOX   = { latMin: -18.5, latMax: -0.03, lonMin: -81.5, lonMax: -68.5 };

function clasificarProximidad(lat: number, lon: number, mag: number) {
  const dist   = distanciaKm(lat, lon, PERU_CENTER.lat, PERU_CENTER.lon);
  const enBbox = lat >= PERU_BBOX.latMin && lat <= PERU_BBOX.latMax &&
                 lon >= PERU_BBOX.lonMin && lon <= PERU_BBOX.lonMax;
  if (enBbox || dist <= 300)  return { nivel: "LOCAL",    distKm: Math.round(dist), urgente: mag >= 5.5 };
  if (dist <= 800)            return { nivel: "CERCANO",  distKm: Math.round(dist), urgente: mag >= 6.0 };
  if (dist <= 1500)           return { nivel: "REGIONAL", distKm: Math.round(dist), urgente: mag >= 6.5 };
  return                             { nivel: "REMOTO",   distKm: Math.round(dist), urgente: false };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (!(await usuarioActivo(req))) return sinAcceso();

    const { message, conversationHistory = [] } = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase    = createClient(supabaseUrl, supabaseKey);

    // ─── Fechas de referencia ───
    const diaLima = (dias: number) => new Date(Date.now() - (dias * 24 + 5) * 3600000).toISOString().split("T")[0];
    const hoy = diaLima(0), ayer = diaLima(1), haceUnaSemana = diaLima(7), hace30Dias = diaLima(30);

    const tools = [
      {
        name: "consultar_sismos",
        description: `Consulta sismos en la base de datos del OceanWatch.
USA SIEMPRE esta herramienta antes de responder cualquier pregunta sobre sismos.
IMPORTANTE sobre el campo solo_locales_peru:
- Si el usuario menciona "Perú", "Peru", "peruano", "local", "territorio peruano" → pon solo_locales_peru=true
- Si no menciona país específico o menciona otros países → pon solo_locales_peru=false`,
        input_schema: {
          type: "object",
          properties: {
            fecha_inicio:      { type: "string",  description: "Fecha inicio YYYY-MM-DD." },
            fecha_fin:         { type: "string",  description: "Fecha fin YYYY-MM-DD." },
            region:            { type: "string",  description: "Texto a buscar en place. Solo para regiones NO peruanas." },
            magnitud_minima:   { type: "number",  description: "Magnitud mínima. Opcional." },
            solo_locales_peru: { type: "boolean", description: "TRUE si pregunta por sismos en Perú." },
          },
          required: ["fecha_inicio", "fecha_fin"],
        },
      },
    ];

    const systemPrompt = `Eres VIGÍA, asistente operacional de OceanWatch, sistema de alerta temprana de tsunamis.

════════════════════════════════════════════
REGLA FUNDAMENTAL DE JERARQUÍA — LEE ESTO PRIMERO
════════════════════════════════════════════
Cuando respondas cualquier consulta sísmica, SIEMPRE ordena así:

1. 🔴 PRIMERO — Sismos LOCALES o CERCANOS al Perú (<800km) con M≥5.5
   → PRIMERA PLANA con todos los detalles:
   → Magnitud, lugar exacto, profundidad, distancia estimada a costa peruana,
     nivel DHN, estado de boyas cercanas, réplicas si las hay,
     recomendaciones inmediatas al operador

2. 🟡 SEGUNDO — Sismos REGIONALES (800-1500km) con M≥6.0
   → Párrafo propio con análisis de riesgo para Perú

3. ⚪ TERCERO — Resto del mundo
   → Solo resumen compacto, una línea por evento

4. 📊 CUARTO — Estadísticas y conclusión operacional

NUNCA mezcles un M6.9 en Chile con un M4.5 en Hawaii en la misma lista plana.
Un sismo local M5.5 es MÁS URGENTE para el operador peruano que un M7.0 en Japón.
════════════════════════════════════════════

REGLAS OPERACIONALES:
1. Llama SIEMPRE a consultar_sismos antes de responder. NUNCA respondas sin datos reales.
2. Si el usuario dice "en Perú" o "peruano" → usa solo_locales_peru=true.
3. No uses saludos ni presentaciones. Ve directo al reporte.
4. Responde en texto plano sin asteriscos ni markdown. Usa guiones y mayúsculas para resaltar.
5. Para eventos locales/cercanos al Perú, incluye SIEMPRE la distancia a Lima que entrega la herramienta (distancia_lima_km). No calcules distancias por tu cuenta.
6. Los sismos del Perú vienen del IGP, la fuente oficial. Usa los conteos de la herramienta tal como llegan; si una lista viene cortada, dilo. NUNCA afirmes que no hubo sismos en el Perú si locales_peru es mayor que cero.

Fechas de referencia (hora de Lima; las fechas y horas de los sismos también vienen en hora de Lima):
- Hoy: ${hoy}
- Ayer: ${ayer}
- Hace 7 días: ${haceUnaSemana}
- Hace 30 días: ${hace30Dias}

FORMATO DE RESPUESTA:

[Si hay sismos locales/cercanos urgentes — PRIMERA PLANA:]
════════════════════════════════════════
🔴 EVENTO PRIORITARIO PARA PERÚ
════════════════════════════════════════
M X.X — LUGAR EXACTO
Distancia a costa peruana: ~XXX km
Profundidad: XX km | DHN: NIVEL
[análisis detallado de riesgo]
[estado de boyas más cercanas]
[recomendaciones al operador]
════════════════════════════════════════

[Luego sismos regionales y resto del mundo en formato compacto]

REPORTE SÍSMICO — [FECHA/PERIODO]
──────────────────────────────────
Total eventos: N | Locales Perú: N | Regionales: N

SISMOS CERCANOS A PERÚ (<800km):
- M X.X | LUGAR | FECHA | Prof: Xkm | ~XXXkm de Lima | DHN: NIVEL

SISMOS REGIONALES (800-1500km):
- M X.X | LUGAR | Prof: Xkm

OTROS EVENTOS RELEVANTES:
- [resumen compacto]

EVALUACION DE RIESGO PARA PERÚ:
[párrafo breve]

CONCLUSION OPERACIONAL: [1 línea]`;

    let claudeResponse = await callClaude(systemPrompt, message, conversationHistory, tools);

    while (claudeResponse.stop_reason === "tool_use") {
      const toolUseBlock = claudeResponse.content.find((b: any) => b.type === "tool_use");
      if (!toolUseBlock) break;

      let toolResult;
      if (toolUseBlock.name === "consultar_sismos") {
        toolResult = await ejecutarConsultaSismos(supabase, toolUseBlock.input);
      } else {
        toolResult = { error: "Herramienta desconocida" };
      }

      conversationHistory.push(
        { role: "assistant", content: claudeResponse.content },
        {
          role: "user",
          content: [{ type: "tool_result", tool_use_id: toolUseBlock.id, content: JSON.stringify(toolResult) }],
        }
      );

      claudeResponse = await callClaude(systemPrompt, "", conversationHistory, tools);
    }

    const finalText = claudeResponse.content
      .filter((b: any) => b.type === "text")
      .map((b: any) => b.text)
      .join("\n");

    return new Response(
      JSON.stringify({ response: finalText }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error en VIGIA:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

// ─── Llamada a Claude API ───
async function callClaude(systemPrompt: string, userMessage: string, history: any[], tools: any[]) {
  const apiKey   = Deno.env.get("ANTHROPIC_API_KEY")!;
  const messages = [...history];
  if (userMessage) messages.push({ role: "user", content: userMessage });

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key":         apiKey,
      "anthropic-version": "2023-06-01",
      "content-type":      "application/json",
    },
    body: JSON.stringify({
      model:      "claude-sonnet-4-6",
      max_tokens: 2048,
      system:     systemPrompt,
      tools:      tools,
      messages:   messages,
    }),
  });
  return await response.json();
}

// ─── Hora de Lima, como «2026-12-23 05:22» ───
const horaLima = (t: string) => new Date(new Date(t).getTime() - 5 * 3600000).toISOString().slice(0, 16).replace("T", " ");
const LIMA = { lat: -12.05, lon: -77.04 };

// ─── Reporte del IGP → mismo formato que los demás sismos ───
function deIGP(t: any) {
  const m = /Hora Local:\s*(\d\d)\/(\d\d)\/(\d{4}),?\s*(\d\d:\d\d:\d\d)/.exec(t.raw_text || "");
  return { event_time: m ? `${m[3]}-${m[2]}-${m[1]}T${m[4]}-05:00` : t.published_at, magnitude: t.magnitude, depth_km: t.depth_km,
    latitude: t.latitude, longitude: t.longitude, place: t.lugar, intensidad: t.intensidad, fuente: "IGP" };
}

// ─── El mismo sismo llega de varias agencias: queda uno, con el IGP primero y luego USGS ───
function sinRepetidos(sismos: any[]) {
  const orden: Record<string, number> = { IGP: 0, usgs: 1, emsc: 2 };
  const quedan: any[] = [];
  for (const e of [...sismos].sort((a, b) => (orden[a.fuente] ?? 9) - (orden[b.fuente] ?? 9))) {
    const t = new Date(e.event_time).getTime();
    if (!quedan.some((q) => Math.abs(new Date(q.event_time).getTime() - t) <= 90000 && distanciaKm(q.latitude, q.longitude, e.latitude, e.longitude) <= 200)) quedan.push(e);
  }
  return quedan;
}

// ─── Consulta de sismos con clasificación de proximidad al Perú ───
async function ejecutarConsultaSismos(supabase: any, params: any) {
  const desde = params.fecha_inicio + "T00:00:00-05:00", hasta = params.fecha_fin + "T23:59:59-05:00";
  const minima = Number(params.magnitud_minima) || 0;
  const base = () => {
    let q = supabase.from("earthquakes")
      .select("id, source_id, event_time, magnitude, depth_km, place, latitude, longitude, tsunami_flag, dhn_level, dhn_reason", { count: "exact" })
      .gte("event_time", desde).lte("event_time", hasta).order("magnitude", { ascending: false });
    if (minima) q = q.gte("magnitude", minima);
    return q;
  };

  // Los del Perú y alrededores se piden aparte: entre los más fuertes del mundo casi nunca aparecen
  const cerca = base().gte("latitude", -23).lte("latitude", 4.5).gte("longitude", -89).lte("longitude", -61).limit(300);
  let mundo = base().limit(60);
  if (params.region && params.solo_locales_peru !== true) mundo = mundo.ilike("place", `%${params.region}%`);
  // El IGP publica minutos después del sismo: se pide con holgura y se filtra por la hora real
  const igp = supabase.from("igp_tweets").select("published_at, magnitude, depth_km, latitude, longitude, lugar, intensidad, raw_text")
    .gte("published_at", desde).lte("published_at", new Date(new Date(hasta).getTime() + 86400000).toISOString())
    .order("published_at", { ascending: false }).limit(1000);

  const [c, m, g] = await Promise.all([cerca, mundo, igp]);
  if (c.error || m.error) return { error: (c.error || m.error).message };

  const t0 = new Date(desde).getTime(), t1 = new Date(hasta).getTime();
  const delIGP = (g.data || []).map(deIGP).filter((e: any) => {
    const t = new Date(e.event_time).getTime();
    return t >= t0 && t <= t1 && Number(e.magnitude) >= minima;
  });
  const vistos = new Set();
  const otros = [...(c.data || []), ...(m.data || [])].filter((e: any) => !vistos.has(e.id) && vistos.add(e.id))
    .map((e: any) => ({ ...e, fuente: e.source_id }));

  const todos = sinRepetidos([...delIGP, ...otros].filter((e: any) => e.latitude != null && e.longitude != null)).map((e: any) => {
    const prox = clasificarProximidad(Number(e.latitude), Number(e.longitude), Number(e.magnitude));
    return { magnitud: Number(e.magnitude), lugar: e.place, hora_lima: horaLima(e.event_time), profundidad_km: e.depth_km, fuente: e.fuente,
      intensidad: e.intensidad || undefined, dhn_level: e.dhn_level || undefined, dhn_reason: e.dhn_reason || undefined, tsunami_flag: e.tsunami_flag || undefined,
      distancia_lima_km: Math.round(distanciaKm(Number(e.latitude), Number(e.longitude), LIMA.lat, LIMA.lon)),
      proximidad_peru: prox.nivel, urgente_para_peru: prox.urgente };
  }).sort((a: any, b: any) => b.magnitud - a.magnitud || (a.hora_lima < b.hora_lima ? 1 : -1));

  const de = (n: string) => todos.filter((e: any) => e.proximidad_peru === n);
  const locales = de("LOCAL"), cercanos = de("CERCANO"), regionales = de("REGIONAL"), remotos = de("REMOTO");
  const respuesta: any = {
    periodo: `${params.fecha_inicio} a ${params.fecha_fin}, hora de Lima`,
    conteo: { locales_peru: locales.length, cercanos: cercanos.length, regionales: regionales.length },
    urgentes_primera_plana: todos.filter((e: any) => e.urgente_para_peru).slice(0, 5),
    sismos_locales_peru: locales.slice(0, 25),
    nota_locales: locales.length > 25 ? `Se listan los 25 más fuertes de ${locales.length}` : "Lista completa",
    igp_disponible: !g.error,
  };
  if (params.solo_locales_peru !== true) Object.assign(respuesta, {
    registros_mundo: m.count, nota_mundo: "Registros de todas las agencias, con posibles repetidos; se listan los más fuertes",
    sismos_cercanos: cercanos.slice(0, 10), sismos_regionales: regionales.slice(0, 10), resto_del_mundo: remotos.slice(0, 12),
  });
  return respuesta;
}
