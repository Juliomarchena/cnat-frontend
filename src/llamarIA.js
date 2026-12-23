import { supabase } from './supabaseClient';

/**
 * llamarIA.js — v1.0 · Única puerta a la IA (función «aria»). MICROHELP © 2026
 * Envía la sesión del usuario: el servidor solo responde a quien inició sesión en OceanWatch.
 */
const ENDPOINT = 'https://zgcjggfbdpfbmivwqjvt.supabase.co/functions/v1/aria';

export async function llamarIA(cuerpo) {
  const { data: { session } } = await supabase.auth.getSession();
  return fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` },
    body: JSON.stringify(cuerpo),
  });
}
