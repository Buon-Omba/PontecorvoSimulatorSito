# Sito di Pontecorvo Simulator

Il sito del gioco (GitHub Pages) e le classifiche online. Il gioco sta in un repository a parte.

## Come funzionano le classifiche

1. Il gioco (dalla 0.12.0) mette nel salvataggio `salvataggio.dat` una copia delle classifiche e la versione
   (`"pegi": 18` o `7`). Il file è criptato: AES-256-CBC, chiave SHA-256 di «Buon-Omba», IV casuale
   (`godot/script/cifratura.gd` nel gioco, `js/cifratura.js` qui).
2. Su `classifiche.html` il giocatore sceglie il file. Il browser lo decifra e tiene solo i record migliori
   (scarta quelli d'esempio della «Nuova partita» e i salvataggi PEGI 7). Il giocatore sceglie un nome. Il salvataggio
   non lascia il browser.
3. Il sito manda nome, codice del nome e record all'**inoltro** (`inoltro/`, una Serverless Function di Scaleway). L'inoltro
   ricontrolla tutto e apre una issue con l'etichetta `invio`. Nella issue mette solo l'impronta SHA-256 del codice.
   Il giocatore non ha bisogno di un account GitHub.
4. L'Action `classifiche.yml` accoglie la issue (`strumenti/accogli_invio.mjs`) e aggiorna `dati/classifiche.json`.
   Poi commenta l'esito, chiude e blocca la issue e ripubblica il sito (`pubblica.yml`).

Le regole (classifiche, ordinamento, limiti, nomi) sono in un solo file, `js/regole.js`, usato dal sito,
dall'inoltro e dall'Action.

**Il nome è del primo che lo usa.** Il codice del nome (32 caratteri casuali) resta nel browser. Per usare lo stesso
nome da un altro dispositivo, si copia dalla voce «Il codice del tuo nome».

**Moderazione.** Per togliere un record o un giocatore, modifica `dati/classifiche.json` a mano. Per vietare un nome,
aggiungilo a `"bloccati"`. Le issue aperte da altri account vengono ignorate dall'Action.

**Limiti onesti.** La chiave di cifratura è nel codice del gioco e del sito. Chiunque legga il codice, o chiami
l'inoltro direttamente, può mandare record finti. La cifratura ferma le modifiche fatte con un editor, non chi si
impegna davvero.

## Messa online (una volta sola)

1. **Repository.** Crealo pubblico, per esempio `Buon-Omba/PontecorvoSimulatorSito`, e fai il push di questa cartella.
   Crea l'etichetta `invio` (Issues > Labels).
2. **Pages.** In Settings > Pages, alla voce Source, scegli «GitHub Actions». Il sito sarà su
   `https://buon-omba.github.io/PontecorvoSimulatorSito/`.
3. **Token per l'inoltro.** In GitHub > Settings > Developer settings > Fine-grained tokens, crea un token che vale
   solo per questo repository, con il permesso *Issues: Read and write*. Le issue risulteranno aperte da Buon-Omba.
4. **Inoltro.** Serve un account Scaleway (piano gratuito: 1.000.000 di richieste al mese). I passi sono in
   [`inoltro/LEGGIMI.md`](inoltro/LEGGIMI.md). L'indirizzo della funzione va in `js/config.js`, alla voce `INOLTRO`.

Finché `INOLTRO` è vuoto, il sito mostra le classifiche e confronta i record, ma non li invia.

## Prove in locale

```sh
python3 -m http.server 8000        # poi http://localhost:8000/classifiche.html
node strumenti/accogli_invio.mjs issue.md   # accoglie a mano il testo di una issue (modifica dati/classifiche.json)
```
