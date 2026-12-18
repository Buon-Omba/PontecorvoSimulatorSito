// Pagina delle classifiche: mostra dati/classifiche.json, legge il salvataggio del giocatore nel browser
// (non lo manda da nessuna parte) e invia all'inoltro solo il nome, il codice del nome e i record migliori.
import { INOLTRO } from "./config.js";
import { decifra } from "./cifratura.js";
import {
  leggiSalvataggio, nomeClassifica, ordineClassifiche, formatta, confronta, cosaConta,
  normalizzaNome, nomeValido, sha256, controllaInvio, PEGI,
} from "./regole.js";

const $ = (id) => document.getElementById(id);
const MOSTRATI = 100;

let dati = { giocatori: {}, classifiche: {} };
let salvataggio = null;          // { versione, record }
let hashCodice = "";
let scheda = null;

// ------------------------------------------------------------------ codice e nome (restano nel browser)
function nuovoCodice() {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");
}

function codice() { return $("codice").value.trim().toLowerCase(); }

async function aggiornaCodice() {
  const c = codice();
  if (/^[0-9a-f]{32}$/.test(c)) {
    localStorage.setItem("pontecorvo.codice", c);
    hashCodice = await sha256(c);
  } else {
    hashCodice = "";
  }
  aggiornaNome();
}

function statoNome() {
  const nome = $("nome").value;
  if (!nome.trim()) return { ok: false, testo: "" };
  if (!nomeValido(nome)) return { ok: false, testo: "Nome non valido: da 2 a 20 caratteri, lettere, numeri, spazi e . _ ' -", male: true };
  if (!hashCodice) return { ok: false, testo: "Il codice del nome non è valido: sono 32 caratteri fra 0-9 e a-f.", male: true };
  const n = normalizzaNome(nome);
  if ((dati.bloccati || []).map(normalizzaNome).includes(n)) return { ok: false, testo: "Questo nome non si può usare.", male: true };
  const g = dati.giocatori?.[n];
  if (!g) return { ok: true, testo: "Nome libero: sarà tuo dal primo invio." };
  if (g.chiave_hash === hashCodice) return { ok: true, testo: `Bentornato, ${g.nome}: il nome è tuo.`, bene: true };
  return { ok: false, testo: `Il nome «${g.nome}» è già di un altro giocatore. Se è tuo, incolla nel «codice del tuo nome» quello che avevi.`, male: true };
}

function aggiornaNome() {
  const s = statoNome();
  const p = $("stato-nome");
  p.textContent = s.testo;
  p.className = s.male ? "avviso" : s.bene ? "nota bene" : "nota";
  localStorage.setItem("pontecorvo.nome", $("nome").value);
  disegnaAnteprima();
  aggiornaInvia();
  if (scheda) disegnaTabella();
}

function mioNome() {
  const s = statoNome();
  return s.ok ? normalizzaNome($("nome").value) : null;
}

// ------------------------------------------------------------------ salvataggio
async function leggiFile(file) {
  $("nome-file").textContent = file.name;
  const err = $("errore-file");
  err.hidden = true;
  salvataggio = null;
  const byte = new Uint8Array(await file.arrayBuffer());
  const testo = await decifra(byte);
  let r;
  if (testo === null) {
    const inizio = new TextDecoder().decode(byte.slice(0, 64)).trimStart();
    r = { errore: inizio.startsWith("{")
      ? "Questo è un salvataggio di una versione vecchia (salvataggio.json, in chiaro), senza classifiche. Aggiorna il gioco alla 0.12.0 o più nuova, carica la partita e salvala: nascerà salvataggio.dat."
      : "Questo file non è un salvataggio di Pontecorvo Simulator: scegli salvataggio.dat." };
  } else {
    r = leggiSalvataggio(testo);
  }
  if (r.errore) {
    err.textContent = r.errore;
    err.hidden = false;
  } else {
    salvataggio = r;
  }
  disegnaAnteprima();
  aggiornaInvia();
}

// il posto che avrebbe il record v nella classifica (contro tutti gli altri nomi)
function posto(chiave, v, nome) {
  const l = (dati.classifiche[chiave] || []).filter((e) => normalizzaNome(e.nome) !== nome);
  return l.filter((e) => confronta(chiave, e.v, v) <= 0).length + 1;
}

function cella(tr, testo, classe) {
  const td = document.createElement("td");
  td.textContent = testo;
  if (classe) td.className = classe;
  tr.append(td);
  return td;
}

function tabella(intestazioni) {
  const t = document.createElement("table");
  const tr = t.createTHead().insertRow();
  for (const [testo, classe] of intestazioni) {
    const th = document.createElement("th");
    th.textContent = testo;
    if (classe) th.className = classe;
    tr.append(th);
  }
  return [t, t.createTBody()];
}

function disegnaAnteprima() {
  const a = $("anteprima");
  if (!salvataggio) {
    a.innerHTML = '<p class="nota">Scegli il salvataggio per vedere i tuoi record e dove arriveresti.</p>';
    return;
  }
  const chiavi = ordineClassifiche(Object.keys(salvataggio.record));
  if (chiavi.length === 0) {
    a.innerHTML = '<p class="avviso">In questo salvataggio non ci sono record tuoi: ci sono solo quelli d\'esempio della «Nuova partita». Batti qualche record e salva di nuovo.</p>';
    return;
  }
  const nome = mioNome() ?? "";
  const [t, corpo] = tabella([["Classifica"], ["Il tuo record"], ["Posto", "num"], ["", "stato"]]);
  for (const k of chiavi) {
    const r = salvataggio.record[k];
    const tr = corpo.insertRow();
    cella(tr, nomeClassifica(k));
    cella(tr, formatta(k, r.v), "valore");
    cella(tr, posto(k, r.v, nome) + "°", "num");
    const prima = (dati.classifiche[k] || []).find((e) => normalizzaNome(e.nome) === nome);
    cella(tr, !prima ? "nuovo" : confronta(k, r.v, prima.v) < 0 ? "migliora il tuo" : "hai già di meglio", "nota stato");
  }
  const scorri = document.createElement("div");
  scorri.className = "scorri";
  scorri.append(t);
  a.replaceChildren(scorri);
  const p = document.createElement("p");
  p.className = "nota";
  p.textContent = `Versione del gioco ${salvataggio.versione}. Per ogni classifica conta il tuo record migliore.`;
  a.append(p);
}

function aggiornaInvia() {
  const pronto = salvataggio && Object.keys(salvataggio.record).length > 0 && statoNome().ok;
  $("invia").disabled = !pronto || !INOLTRO;
  if (pronto && !INOLTRO) $("esito").textContent = "L'invio dei record non è ancora attivo: per ora puoi solo confrontarli.";
}

async function invia() {
  const inv = { nome: $("nome").value.trim().replace(/\s+/g, " "), chiave: codice(), pegi: PEGI, versione: salvataggio.versione, record: salvataggio.record };
  const errore = controllaInvio(inv);
  const esito = $("esito");
  if (errore) { esito.textContent = "Non si può inviare: " + errore + "."; esito.className = "avviso"; return; }
  $("invia").disabled = true;
  esito.className = "nota";
  esito.textContent = "Invio in corso…";
  try {
    const r = await fetch(INOLTRO, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(inv) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.errore || `errore ${r.status}`);
    esito.className = "nota bene";
    esito.replaceChildren("Inviato! Le classifiche si aggiornano in un paio di minuti: ricarica la pagina. L'esito è anche nella ");
    const a = document.createElement("a");
    a.href = j.indirizzo;
    a.textContent = `issue #${j.issue}`;
    esito.append(a, ".");
  } catch (e) {
    esito.className = "avviso";
    esito.textContent = "Invio non riuscito: " + e.message;
    $("invia").disabled = false;
  }
}

// ------------------------------------------------------------------ classifiche
function disegnaSchede() {
  const chiavi = ordineClassifiche(Object.keys(dati.classifiche).filter((k) => dati.classifiche[k].length));
  const s = $("schede");
  s.replaceChildren();
  if (!chiavi.length) {
    $("tabella").innerHTML = '<p class="nota">Ancora nessun record: carica il tuo e sarai il primo.</p>';
    return;
  }
  if (!chiavi.includes(scheda)) scheda = chiavi[0];
  for (const k of chiavi) {
    const b = document.createElement("button");
    b.type = "button";
    b.role = "tab";
    b.textContent = nomeClassifica(k).replace("Kartodromo: giri in ", "Kart: ").replace("Ballo a tempo: ", "").replace("Jam session: ", "Jam: ");
    b.title = nomeClassifica(k);
    b.setAttribute("aria-selected", String(k === scheda));
    b.addEventListener("click", () => { scheda = k; disegnaSchede(); });
    s.append(b);
  }
  disegnaTabella();
}

function disegnaTabella() {
  const l = dati.classifiche[scheda] || [];
  const nome = mioNome();
  const [t, corpo] = tabella([["#", "num"], ["Nome"], [cosaConta(scheda)], ["Data", "data"]]);
  const cap = t.createCaption();
  cap.textContent = nomeClassifica(scheda);
  cap.className = "nascosto";
  l.slice(0, MOSTRATI).forEach((e, i) => {
    const tr = corpo.insertRow();
    if (nome && normalizzaNome(e.nome) === nome) tr.className = "mio";
    cella(tr, ["🥇", "🥈", "🥉"][i] ?? `${i + 1}°`, "num");
    cella(tr, e.nome);
    cella(tr, formatta(scheda, e.v), "valore");
    cella(tr, new Date(e.data).toLocaleDateString("it-IT"), "data");
  });
  const scorri = document.createElement("div");
  scorri.className = "scorri";
  scorri.append(t);
  $("tabella").replaceChildren(scorri);
  if (l.length > MOSTRATI) {
    const p = document.createElement("p");
    p.className = "nota";
    p.textContent = `I primi ${MOSTRATI} di ${l.length}.`;
    $("tabella").append(p);
  }
}

// ------------------------------------------------------------------ avvio
async function avvia() {
  $("codice").value = localStorage.getItem("pontecorvo.codice") || nuovoCodice();
  $("nome").value = localStorage.getItem("pontecorvo.nome") || "";
  $("codice").addEventListener("input", aggiornaCodice);
  $("nome").addEventListener("input", aggiornaNome);
  $("file").addEventListener("change", (e) => e.target.files[0] && leggiFile(e.target.files[0]));
  $("invia").addEventListener("click", invia);
  $("copia").addEventListener("click", async () => {
    await navigator.clipboard.writeText(codice()).catch(() => {});
    $("copia").textContent = "Copiato";
    setTimeout(() => { $("copia").textContent = "Copia"; }, 1500);
  });
  try {
    const r = await fetch("dati/classifiche.json", { cache: "no-cache" });
    dati = await r.json();
    if (dati.aggiornato) $("aggiornato").textContent = "Aggiornate il " + new Date(dati.aggiornato).toLocaleDateString("it-IT") + ".";
  } catch {
    $("tabella").innerHTML = '<p class="avviso">Le classifiche non si caricano: riprova fra poco.</p>';
  }
  dati.giocatori ||= {};
  dati.classifiche ||= {};
  await aggiornaCodice();
  disegnaSchede();
}

avvia();
