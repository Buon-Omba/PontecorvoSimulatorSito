# Sito di Pontecorvo Simulator

Il sito del gioco, su GitHub Pages. Il gioco sta in un repository a parte.

È un sito statico: niente cookie, niente `localStorage`, niente risorse di terzi (il carattere è in `font/`).
L'informativa privacy è in fondo a `index.html`.

## Messa online (una volta sola)

In Settings > Pages, alla voce Source, scegli «GitHub Actions». A ogni push su `main` l'Action `pubblica.yml`
pubblica il sito su `https://buon-omba.github.io/PontecorvoSimulatorSito/`.

## Prove in locale

```sh
python3 -m http.server 8000        # poi http://localhost:8000/
```
