// Inoltro delle classifiche: riceve dal sito (GitHub Pages) l'invio di un giocatore, lo controlla con le stesse
// regole del sito (js/regole.js) e apre una issue nel repository del sito. Il giocatore non ha bisogno di un
// account GitHub: la issue la apre il token, che sta solo nei segreti dell'inoltro e mai nel sito.
// Del codice del nome qui arriva la versione in chiaro, ma nella issue va solo la sua impronta SHA-256.
// Non salva niente e non registra indirizzi IP: l'indirizzo serve solo a contare gli invii, in memoria.
//
// Gira su Scaleway Serverless Functions (handler.js, vedi LEGGIMI.md). Variabili:
//   GITHUB_TOKEN  (segreta) token «fine-grained» solo per il repository del sito, permesso Issues: lettura e scrittura
//   REPOSITORY    es. Buon-Omba/PontecorvoSimulatorSito
//   ORIGINE       indirizzo del sito, es. https://buon-omba.github.io (più indirizzi separati da virgola)
import { controllaInvio, sha256, nomeClassifica, formatta, ordineClassifiche } from "../js/regole.js";

const MASSIMO = 16 * 1024;        // byte di un invio
const PER_MINUTO = 5;             // invii al minuto dallo stesso indirizzo (per istanza: con max-scale 1 vale per tutti)
const recenti = new Map();        // indirizzo -> [istanti], solo in memoria

function troppi(ip) {
  const ora = Date.now();
  for (const [k, l] of recenti) {
    const ok = l.filter((t) => ora - t < 60000);
    if (ok.length) recenti.set(k, ok); else recenti.delete(k);
  }
  const l = recenti.get(ip) || [];
  if (l.length >= PER_MINUTO) return true;
  l.push(ora);
  recenti.set(ip, l);
  return false;
}

function origini(env) {
  return String(env.ORIGINE || "").split(",").map((s) => s.trim()).filter(Boolean);
}

function cors(origine, env) {
  const o = origini(env);
  return {
    "Access-Control-Allow-Origin": o.includes(origine) ? origine : o[0] || "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

// richiesta: { metodo, origine, ip, corpo } -> risposta: { stato, intestazioni, corpo }
export async function gestisci(rq, env, invia = fetch) {
  const intestazioni = cors(rq.origine, env);
  const risposta = (corpo, stato) => ({
    stato, intestazioni: { ...intestazioni, "Content-Type": "application/json; charset=utf-8" }, corpo: JSON.stringify(corpo),
  });
  if (rq.metodo === "OPTIONS") return { stato: 204, intestazioni, corpo: "" };
  if (rq.metodo !== "POST") return risposta({ errore: "Qui si mandano solo le classifiche (POST)." }, 405);
  if (origini(env).length && !origini(env).includes(rq.origine)) {
    return risposta({ errore: "Gli invii arrivano solo dal sito del gioco." }, 403);
  }
  if (troppi(rq.ip || "?")) return risposta({ errore: "Troppi invii di fila: riprova fra qualche minuto." }, 429);
  const testo = rq.corpo || "";
  if (testo.length > MASSIMO) return risposta({ errore: "Invio troppo grande." }, 413);
  let inv;
  try { inv = JSON.parse(testo); } catch { return risposta({ errore: "Invio illeggibile." }, 400); }
  const errore = controllaInvio(inv);
  if (errore) return risposta({ errore: "Invio non valido: " + errore + "." }, 400);

  const nome = inv.nome.normalize("NFKC").trim().replace(/\s+/g, " ");
  const pulito = {
    nome,
    chiave_hash: await sha256(inv.chiave),
    pegi: 18,
    versione: inv.versione,
    record: Object.fromEntries(Object.keys(inv.record).map((k) => [k, { v: inv.record[k].v, data: inv.record[k].data }])),
  };
  const tabella = ordineClassifiche(Object.keys(pulito.record))
    .map((k) => `| ${nomeClassifica(k)} | ${formatta(k, pulito.record[k].v)} | ${pulito.record[k].data} |`);
  const corpo = [
    `Record di **${nome}** dal sito (versione del gioco ${inv.versione}). L'Action li mette in classifica e chiude questa issue.`,
    "",
    "| Classifica | Record | Data |",
    "|---|---|---|",
    ...tabella,
    "",
    "```json",
    JSON.stringify(pulito),
    "```",
  ].join("\n");

  const g = await invia(`https://api.github.com/repos/${env.REPOSITORY}/issues`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "pontecorvo-classifiche",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ title: `Classifiche: ${nome}`, body: corpo, labels: ["invio"] }),
  });
  if (!g.ok) return risposta({ errore: `GitHub non ha accettato l'invio (${g.status}). Riprova più tardi.` }, 502);
  const issue = await g.json();
  return risposta({ ok: true, issue: issue.number, indirizzo: issue.html_url }, 200);
}
