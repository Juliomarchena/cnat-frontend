import React from 'react';

/**
 * Bandera.jsx — v1.1
 * Banderita del país de un sismo, según el texto del lugar que envían las agencias sísmicas. MICROHELP © 2026
 * Son imágenes propias (public/flags, flag-icons, licencia MIT): Windows no dibuja los emojis de banderas.
 * En alta mar, lejos de un país (dorsales oceánicas), no se pone ninguna.
 */

const ISO = 'af al dz as ad ao ai ag ar am aw au at az bs bh bd bb by be bz bj bm bt bo ba bw br bn bg bf bi kh cm ca cv ky cf td cl cn co km cg cd ck cr ci hr cu cw cy cz dk dj dm do ec eg sv gq er ee sz et fk fo fj fi fr gf pf ga gm ge de gh gi gr gl gd gp gu gt gg gn gw gy ht hn hk hu is in id ir iq ie im il it jm jp je jo kz ke ki kp kr kw kg la lv lb ls lr ly li lt lu mo mg mw my mv ml mt mh mq mr mu yt mx fm md mc mn me ms ma mz mm na nr np nl nc nz ni ne ng nu nf mk mp no om pk pw ps pa pg py pe ph pn pl pt pr qa re ro ru rw sh kn lc vc ws sm st sa sn rs sc sl sg sx sk si sb so za gs ss es lk sd sr se ch sy tw tj tz th tl tg tk to tt tn tr tm tc tv ug ua ae gb us uy uz vu va ve vn vg vi wf ye zm zw aq'.split(' ');
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, 'and').replace(/\bst\b\.?/g, 'saint').replace(/[^a-z]+/g, ' ').trim();
const PAISES = (() => {
  const m = {};
  ['en', 'es'].forEach(l => { try { const d = new Intl.DisplayNames([l], { type:'region' }); ISO.forEach(c => { m[norm(d.of(c.toUpperCase()))] = c; }); } catch { /* navegador antiguo: quedan los alias */ } });
  const alias = { us:'alabama alaska arizona arkansas california colorado connecticut delaware florida hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio oklahoma oregon pennsylvania|rhode island|south carolina|south dakota|tennessee texas utah vermont virginia washington|west virginia|wisconsin wyoming|aleutian islands|united states' };
  alias.us.split('|').forEach(p => (/^(new|north|south|rhode|west|aleutian|united) /.test(p) ? [p] : p.split(' ')).forEach(x => { m[x] = 'us'; }));
  Object.assign(m, { turkey:'tr', turkiye:'tr', burma:'mm', myanmar:'mm', russia:'ru', 'kuril islands':'ru', 'timor leste':'tl', 'u s virgin islands':'vi', 'fiji islands':'fj', 'kermadec islands':'nz', 'galapagos islands':'ec', 'easter island':'cl', 'loyalty islands':'nc',
    'mariana islands':'mp', 'south sandwich islands':'gs', 'banda sea':'id', 'flores sea':'id', 'savu sea':'id', 'java sea':'id', 'molucca sea':'id', 'bismarck sea':'pg', 'solomon sea':'pg', 'santa cruz islands':'sb', 'islas aleutianas':'us', 'islas kuriles':'ru', 'kamchatka':'ru', 'off west coast of mexico':'mx', 'south philippine sea':'ph', 'd entrecasteaux islands':'pg', 'revilla gigedo islands':'mx', 'macquarie island':'au', 'prince edward islands':'za', 'wallis and futuna':'wf', 'saint eustatius and saba':'nl', 'south korea':'kr', 'north korea':'kp', 'crete':'gr', 'sumatra':'id', 'java':'id', 'sulawesi':'id', 'england':'gb', 'scotland':'gb' });
  return m;
})();
const NOMBRES = Object.keys(PAISES).filter(n => n.length > 3).sort((a, b) => b.length - a.length);
// Siglas que USGS y EMSC ponen al final: "Pinnacles, CA", "Maneadero, B.C., MX"
const SIGLAS = { mx:'mx', ca:'us', nv:'us', tx:'us', ok:'us', ak:'us', hi:'us', wa:'us', or:'us', ut:'us', nm:'us' };

/** Código del país (dos letras) o null. Primero mira lo que sigue a la última coma y luego el texto completo. */
export function paisDe(lugar, fuente) {
  if (String(fuente || '').toLowerCase().includes('igp')) return 'pe';
  const fin = norm(String(lugar || '').split(',').pop()), todo = ` ${norm(lugar)} `;
  if (PAISES[fin]) return PAISES[fin];
  if (String(lugar).includes(',') && SIGLAS[fin]) return SIGLAS[fin];
  const n = NOMBRES.find(x => ` ${fin} `.includes(` ${x} `)) || NOMBRES.find(x => todo.includes(` ${x} `));
  return n ? PAISES[n] : null;
}

export default function Bandera({ lugar, fuente, alto = 11 }) {
  const c = paisDe(lugar, fuente);
  if (!c) return <span style={{ display:'inline-block', width:alto * 4 / 3, flexShrink:0 }}/>;
  return <img src={`/flags/${c}.svg`} alt={c.toUpperCase()} loading="lazy" width={alto * 4 / 3} height={alto} style={{ borderRadius:2, flexShrink:0, boxShadow:'0 0 0 1px #33415588' }}/>;
}
