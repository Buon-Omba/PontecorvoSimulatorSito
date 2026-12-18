// Adattatore per Scaleway Serverless Functions (runtime node22, ES modules, handler «handler.handle»).
// L'evento HTTP di Scaleway ha httpMethod, headers, body (stringa) e isBase64Encoded.
import { gestisci } from "./inoltro.js";

function intestazione(h, nome) {
  for (const k of Object.keys(h || {})) {
    if (k.toLowerCase() === nome) return Array.isArray(h[k]) ? h[k][0] : h[k];
  }
  return "";
}

async function handle(event) {
  const corpo = event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "";
  const r = await gestisci({
    metodo: String(event.httpMethod || "").toUpperCase(),
    origine: intestazione(event.headers, "origin"),
    ip: String(intestazione(event.headers, "x-forwarded-for")).split(",")[0].trim(),
    corpo,
  }, process.env);
  return { statusCode: r.stato, headers: r.intestazioni, body: r.corpo };
}

export { handle };
