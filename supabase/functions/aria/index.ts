// ARIA - Asistente IA de OceanWatch
// Edge Function (proxy seguro)
// Versión 5: exige sesión iniciada y limita el tamaño de cada pedido
// MICROHELP © 2026
//
// Esta función recibe el system prompt y los mensajes desde el frontend,
// les agrega la API key de Anthropic (guardada como secret del servidor)
// y reenvía la petición a Claude. La llave NUNCA viaja al navegador.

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

serve(async (req) => {
  // Responder al preflight de CORS
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    if (!(await usuarioActivo(req))) return sinAcceso();

    // El frontend nos manda el system prompt ya armado y los mensajes
    const { system, messages, max_tokens } = await req.json();

    // Topes: ningún pedido legítimo de OceanWatch se acerca a ellos
    if (!Array.isArray(messages) || !messages.length || JSON.stringify([system, messages]).length > 400000) {
      return new Response(JSON.stringify({ error: "Pedido no válido o demasiado largo." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // La llave vive SOLO en el servidor (secret de Supabase)
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY")!;

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-6",
        max_tokens: Math.min(Number(max_tokens) || 2000, 2000),
        system: system,
        messages: messages,
      }),
    });

    const data = await response.json();

    // Devolvemos al frontend solo el texto de la respuesta
    const text = data.content?.[0]?.text || JSON.stringify(data);

    return new Response(
      JSON.stringify({ response: text }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Error en ARIA:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});