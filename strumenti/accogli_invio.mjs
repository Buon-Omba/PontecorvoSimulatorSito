// Accoglie un invio di classifiche arrivato come issue (dall'inoltro, inoltro/inoltro.js) e aggiorna
// dati/classifiche.json. Lo lancia l'Action .github/workflows/classifiche.yml; si prova anche a mano:
//   node strumenti/accogli_invio.mjs <file con il testo della issue>
// Scrive in esito.md il commento da lasciare sulla issue ed esce con 0 se i dati sono cambiati, 2 se l'invio è
// stato rifiutato (dati invariati), 1 per un errore.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { controllaInvio, accogli, nomeClassifica, normalizzaNome } from "../js/regole.js";

const DATI = new URL("../dati/classifiche.json", import.meta.url);
const ESITO = "esito.md";

function testoIssue() {
  if (process.argv[2]) return readFileSync(process.argv[2], "utf8");
  const ev = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
  return ev.issue?.body || "";
}

function rifiuta(motivo) {
  writeFileSync(ESITO, `Invio non accolto: ${motivo}\n`);
  console.log("rifiutato:", motivo);
  process.exit(2);
}

const corpo = testoIssue();
const m = corpo.match(/```json\s*\n([\s\S]*?)\n```/);
if (!m) rifiuta("nella issue non c'è il blocco JSON dell'invio.");
let inv;
try { inv = JSON.parse(m[1]); } catch { rifiuta("il blocco JSON non si legge."); }
const errore = controllaInvio(inv, { conHash: true });
if (errore) rifiuta(errore + ".");

const dati = existsSync(DATI) ? JSON.parse(readFileSync(DATI, "utf8")) : {};
const oggi = new Date().toISOString().slice(0, 10);
const r = accogli(dati, inv, oggi);
if (r.errore) rifiuta(r.errore);

writeFileSync(DATI, JSON.stringify(dati, null, 1) + "\n");
const righe = r.esiti.map((e) =>
  `| ${nomeClassifica(e.chiave)} | ${e.valore} | ${e.posto ? e.posto + "°" : "fuori classifica"} | ${e.migliorato ? "nuovo record" : "il record di prima era migliore"} |`);
writeFileSync(ESITO, [
  `Classifiche aggiornate per **${dati.giocatori[normalizzaNome(inv.nome)].nome}**.`,
  "",
  "| Classifica | Record | Posto | |",
  "|---|---|---|---|",
  ...righe,
  "",
].join("\n"));
console.log(readFileSync(ESITO, "utf8"));
process.exit(0);
