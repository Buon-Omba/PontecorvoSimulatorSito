// Regole delle classifiche online di Pontecorvo Simulator.
// Un solo file per tre posti: il sito (nel browser), l'inoltro (inoltro/inoltro.js) e l'Action che accoglie gli
// invii (strumenti/accogli_invio.mjs). Così il controllo è uguale dappertutto.
//
// Una classifica ha una chiave:
//   giri:kart, giri:panda          tempo sul giro in secondi                  (meno è meglio)
//   fattoria                       semina e raccolto in secondi              (meno è meglio)
//   ballo:festa, ballo:carnevale,  [combo, punti]                            (combo più lunga, poi più punti)
//   ballo:hobbit, ballo:jam:<titolo>
//   calcetto                       [gol fatti, gol subiti] di una vittoria  (più differenza, poi più gol)
// Ogni giocatore compare una volta per classifica, col suo record migliore.

export const POSTI = 200;                 // quanti nomi tiene ogni classifica
export const PEGI = 18;                   // solo i salvataggi della versione PEGI 18

// i record d'esempio che il gioco mette con «Nuova partita» (menu.gd, classifiche_iniziali) non sono del giocatore
const DATA_FINTA = "2026-11-13 15:00:00";
const NOMI_FINTI = ["Zio Mario", "Peppe di Mariuccia", "Pasquale"];

const BALLI = { festa: "Boario Fest", carnevale: "Carnevale", hobbit: "Festa hobbit" };
const VEICOLI = { kart: "Kart", panda: "Panda" };

const RE_NOME = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{1,19}$/u;
const RE_CHIAVE = /^(giri:(kart|panda)|fattoria|calcetto|ballo:(festa|carnevale|hobbit)|ballo:jam:[\p{L}\p{N} ._'()&,!-]{1,60})$/u;
const RE_DATA = /^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/;
const RE_VERSIONE = /^\d+\.\d+\.\d+$/;

export function tipo(chiave) {
  if (chiave.startsWith("giri:") || chiave === "fattoria") return "tempo";
  if (chiave.startsWith("ballo:")) return "combo";
  if (chiave === "calcetto") return "calcetto";
  return null;
}

export function nomeClassifica(chiave) {
  if (chiave.startsWith("giri:")) return "Kartodromo: giri in " + (VEICOLI[chiave.slice(5)] || chiave.slice(5));
  if (chiave.startsWith("ballo:jam:")) return "Jam session: " + chiave.slice(10);
  if (chiave.startsWith("ballo:")) return "Ballo a tempo: " + (BALLI[chiave.slice(6)] || chiave.slice(6));
  if (chiave === "calcetto") return "Calcetto da Pezzy";
  if (chiave === "fattoria") return "Trattore di Nonno Giovanni";
  return chiave;
}

// che cosa conta in quella classifica, per l'intestazione della colonna
export function cosaConta(chiave) {
  return { tempo: "Tempo", combo: "Combo", calcetto: "Vittoria" }[tipo(chiave)] || "";
}

// l'ordine in cui compaiono le classifiche
export function ordineClassifiche(chiavi) {
  const peso = (k) => k === "fattoria" ? 0 : k === "giri:kart" ? 1 : k === "giri:panda" ? 2 : k === "calcetto" ? 3
    : k.startsWith("ballo:jam:") ? 5 : 4;
  return [...chiavi].sort((a, b) => peso(a) - peso(b) || nomeClassifica(a).localeCompare(nomeClassifica(b), "it"));
}

// < 0 se il record a è migliore di b (v = i valori del record)
export function confronta(chiave, a, b) {
  switch (tipo(chiave)) {
    case "tempo": return a[0] - b[0];
    case "combo": return (b[0] - a[0]) || (b[1] - a[1]);
    case "calcetto": return ((b[0] - b[1]) - (a[0] - a[1])) || (b[0] - a[0]);
  }
  return 0;
}

function dueCifre(n) { return String(n).padStart(2, "0"); }

export function formatta(chiave, v) {
  switch (tipo(chiave)) {
    case "tempo": {
      const s = v[0], m = Math.floor(s / 60), r = s - m * 60;
      const dec = chiave === "fattoria" ? 1 : 2;
      const [int, fr] = r.toFixed(dec).split(".");
      return `${m}:${dueCifre(int)}.${fr}`;
    }
    case "combo": return `combo x${v[0]} · ${v[1].toLocaleString("it-IT")} punti`;
    case "calcetto": return `${v[0] - v[1] > 0 ? "+" : ""}${v[0] - v[1]} (${v[0]}-${v[1]})`;
  }
  return String(v);
}

// i valori di un record sono plausibili? (numeri e limiti larghi: il controllo vero lo fa chi gestisce il sito)
export function valoriValidi(chiave, v) {
  if (!Array.isArray(v) || !v.every((x) => typeof x === "number" && Number.isFinite(x))) return false;
  switch (tipo(chiave)) {
    case "tempo":
      return v.length === 1 && (chiave === "fattoria" ? v[0] >= 30 && v[0] <= 36000 : v[0] >= 5 && v[0] <= 600);
    case "combo":
      return v.length === 2 && Number.isInteger(v[0]) && Number.isInteger(v[1]) && v[0] >= 1 && v[0] <= 5000 && v[1] >= 0 && v[1] <= 10000000;
    case "calcetto":
      return v.length === 2 && Number.isInteger(v[0]) && Number.isInteger(v[1]) && v[0] > v[1] && v[1] >= 0 && v[0] <= 99;
  }
  return false;
}

export function chiaveValida(chiave) { return typeof chiave === "string" && RE_CHIAVE.test(chiave); }

// due nomi che si scrivono uguale a meno di maiuscole e spazi sono lo stesso giocatore
export function normalizzaNome(nome) {
  return String(nome).normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}

export function nomeValido(nome) {
  return typeof nome === "string" && RE_NOME.test(nome.normalize("NFKC").trim().replace(/\s+/g, " "));
}

function arrotonda(x, cifre) { const f = 10 ** cifre; return Math.round(x * f) / f; }

// dal contenuto (già decifrato: js/cifratura.js) di salvataggio.dat ai record migliori del giocatore, uno per classifica.
// Restituisce { errore } oppure { versione, record: { chiave: { v: [...], data } }, scartati }
export function leggiSalvataggio(testo) {
  let d;
  try { d = typeof testo === "string" ? JSON.parse(testo) : testo; } catch {
    return { errore: "Questo file non è un salvataggio di Pontecorvo Simulator (non si legge come JSON)." };
  }
  if (!d || typeof d !== "object" || !("data" in d) || !("giocatore" in d)) {
    return { errore: "Questo file non è un salvataggio di Pontecorvo Simulator: scegli salvataggio.dat." };
  }
  if (!("pegi" in d) || !("classifiche" in d)) {
    return { errore: "Questo salvataggio è di una versione vecchia, che non ci mette le classifiche. Aggiorna il gioco (0.12.0 o più nuova), apri la partita e salvala di nuovo." };
  }
  if (Number(d.pegi) !== PEGI) {
    return { errore: "Le classifiche online sono solo per la versione PEGI 18 del gioco." };
  }
  const c = d.classifiche || {};
  const grezzi = {};      // chiave -> [[valori], data]
  const aggiungi = (chiave, valori, data) => { (grezzi[chiave] ||= []).push([valori, data]); };
  for (const [veicolo, l] of Object.entries(c.giri?.giri || {})) {
    for (const r of l || []) aggiungi("giri:" + veicolo, [arrotonda(Number(r[0]), 2)], r[1]);
  }
  for (const [dove, l] of Object.entries(c.ballo?.classifica || {})) {
    for (const r of l || []) aggiungi("ballo:" + dove, [Math.round(Number(r[0])), Math.round(Number(r[1]))], r[2]);
  }
  for (const r of c.calcetto?.calcetto?.vinte || []) aggiungi("calcetto", [Math.round(Number(r[0])), Math.round(Number(r[1]))], r[2]);
  for (const r of c.fattoria?.fattoria?.tempi || []) aggiungi("fattoria", [arrotonda(Number(r[0]), 1)], r[1]);

  const record = {};
  let scartati = 0;
  for (const [chiave, l] of Object.entries(grezzi)) {
    if (!chiaveValida(chiave)) { scartati += l.length; continue; }
    let migliore = null;
    for (const [v, data] of l) {
      const d = String(data ?? "");
      if (d === DATA_FINTA || NOMI_FINTI.includes(d)) continue;       // i record d'esempio
      if (!valoriValidi(chiave, v) || !RE_DATA.test(d)) { scartati++; continue; }
      if (!migliore || confronta(chiave, v, migliore.v) < 0) migliore = { v, data: d.slice(0, 10) };
    }
    if (migliore) record[chiave] = migliore;
  }
  const versione = RE_VERSIONE.test(String(d.versione)) ? String(d.versione) : "?";
  return { versione, record, scartati };
}

// controlla un invio: { nome, chiave | chiave_hash, pegi, versione, record }. Restituisce "" o il motivo
export function controllaInvio(inv, { conHash = false } = {}) {
  if (!inv || typeof inv !== "object") return "invio vuoto";
  if (!nomeValido(inv.nome)) return "nome non valido: da 2 a 20 caratteri, lettere, numeri, spazi e . _ ' -";
  if (conHash) {
    if (typeof inv.chiave_hash !== "string" || !/^[0-9a-f]{64}$/.test(inv.chiave_hash)) return "codice del nome non valido";
  } else if (typeof inv.chiave !== "string" || !/^[0-9a-f]{32,64}$/.test(inv.chiave)) return "codice del nome non valido";
  if (Number(inv.pegi) !== PEGI) return "solo la versione PEGI 18";
  if (typeof inv.versione !== "string" || !(RE_VERSIONE.test(inv.versione) || inv.versione === "?")) return "versione non valida";
  if (!inv.record || typeof inv.record !== "object" || Array.isArray(inv.record)) return "nessun record";
  const chiavi = Object.keys(inv.record);
  if (chiavi.length === 0) return "nessun record da caricare";
  if (chiavi.length > 40) return "troppe classifiche";
  for (const k of chiavi) {
    const r = inv.record[k];
    if (!chiaveValida(k)) return "classifica sconosciuta: " + k;
    if (!r || !valoriValidi(k, r.v) || typeof r.data !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(r.data)) return "record non valido in " + k;
  }
  return "";
}

// SHA-256 esadecimale (browser e Node 20+ hanno crypto.subtle)
export async function sha256(testo) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(testo));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

// mette un invio già controllato nei dati delle classifiche. Restituisce { errore } oppure { esiti: [...] }
// dati = { aggiornato, giocatori: { nome_normalizzato: { nome, chiave_hash, dal } }, bloccati: [...], classifiche: { chiave: [ { nome, v, data, versione } ] } }
export function accogli(dati, inv, oggi) {
  const n = normalizzaNome(inv.nome);
  dati.giocatori ||= {};
  dati.classifiche ||= {};
  if ((dati.bloccati || []).map(normalizzaNome).includes(n)) return { errore: "Questo nome non si può usare." };
  const g = dati.giocatori[n];
  if (g && g.chiave_hash !== inv.chiave_hash) {
    return { errore: `Il nome «${g.nome}» è già di un altro giocatore. Scegline un altro, o usa il codice del nome che avevi la prima volta.` };
  }
  if (!g) dati.giocatori[n] = { nome: inv.nome.normalize("NFKC").trim().replace(/\s+/g, " "), chiave_hash: inv.chiave_hash, dal: oggi };
  const nome = dati.giocatori[n].nome;
  const esiti = [];
  for (const chiave of ordineClassifiche(Object.keys(inv.record))) {
    const r = inv.record[chiave];
    const l = (dati.classifiche[chiave] ||= []);
    const i = l.findIndex((e) => normalizzaNome(e.nome) === n);
    let migliorato = false;
    if (i < 0) { l.push({ nome, v: r.v, data: r.data, versione: inv.versione }); migliorato = true; }
    else if (confronta(chiave, r.v, l[i].v) < 0) { l[i] = { nome, v: r.v, data: r.data, versione: inv.versione }; migliorato = true; }
    l.sort((a, b) => confronta(chiave, a.v, b.v) || a.data.localeCompare(b.data));
    dati.classifiche[chiave] = l.slice(0, POSTI);
    const posto = dati.classifiche[chiave].findIndex((e) => normalizzaNome(e.nome) === n);
    esiti.push({ chiave, migliorato, posto: posto < 0 ? null : posto + 1, valore: formatta(chiave, r.v) });
  }
  dati.aggiornato = oggi;
  return { esiti };
}
