# Inoltro delle classifiche su Scaleway

Una Serverless Function di Scaleway (azienda francese, datacenter in Europa). Riceve gli invii dal sito e apre le
issue su GitHub con il token, che resta solo qui. Il piano gratuito comprende 1.000.000 di richieste al mese.

- `inoltro.js`: il lavoro vero (controlli con `../js/regole.js`, issue su GitHub).
- `handler.js`: l'adattatore per Scaleway (handler `handler.handle`).
- `prepara.sh`: crea `inoltro.zip` da caricare.

## 1. Il token GitHub

GitHub > Settings > Developer settings > Personal access tokens > **Fine-grained tokens** > Generate new token:
- Repository access: *Only select repositories* > solo il repository del sito.
- Permissions > Repository permissions > **Issues: Read and write**. Nient'altro.
- Scadenza: la più lunga che ti va di gestire. Quando scade, rigeneralo e aggiorna il segreto (punto 3).

## 2. La funzione

```sh
./prepara.sh          # crea inoltro.zip
```

Nella console Scaleway (console.scaleway.com) > Serverless > Functions:
1. **Create namespace**: per esempio `pontecorvo`, regione Paris (`fr-par`), Amsterdam o Varsavia.
2. Nel namespace, **Create function**:
   - Runtime **Node 22** (`node22`), carica `inoltro.zip`, handler **`handler.handle`**.
   - Privacy **public**: la chiama il browser dei giocatori.
   - Resources: 128 MB bastano. Scaling: min **0**, max **1**. Con una sola istanza il limite di 5 invii al minuto
     per indirizzo vale per tutti, e non si spende oltre il piano gratuito anche se qualcuno insiste.

## 3. Variabili e segreto

Nella funzione > Settings:
- Environment variables:
  - `REPOSITORY` = `Buon-Omba/PontecorvoSimulatorSito`
  - `ORIGINE` = `https://buon-omba.github.io`. Se il sito avrà un dominio tuo, aggiungilo separato da una virgola,
    per esempio `https://buon-omba.github.io,https://www.buon-omba.it`.
- **Secret** environment variables: `GITHUB_TOKEN` = il token del punto 1.

Poi **Deploy**. L'indirizzo della funzione (`https://….functions.fnc.fr-par.scw.cloud`) va in `../js/config.js`, alla
voce `INOLTRO`, e va pubblicato.

## Aggiornare

Quando cambiano `inoltro.js` o `../js/regole.js`, lancia `./prepara.sh` e ricarica lo zip nella funzione (Deploy).
Dalla riga di comando, con la [CLI di Scaleway](https://www.scaleway.com/en/docs/scaleway-cli/quickstart/):

```sh
scw function deploy name=classifiche namespace-id=<ID del namespace> runtime=node22 zip-file=inoltro.zip
```

## Privacy

L'inoltro non salva niente. L'indirizzo IP serve solo a contare gli invii dell'ultimo minuto, in memoria, e sparisce
quando la funzione si spegne. Nella issue pubblica finiscono solo il nome scelto, i record, la versione del gioco e
l'impronta SHA-256 del codice del nome.
