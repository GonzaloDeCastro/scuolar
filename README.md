# Esploratori di Sicilia

Gioco didattico per la **4ª e la 5ª primaria**: la classe esplora la Sicilia su una mappa vera e impara geografia e storia.

**Gioca:** https://gonzalodecastro.github.io/scuolar/ (sulla LIM o su un computer collegato al proiettore)

## Come si gioca

1. L'insegnante apre la pagina sulla LIM e sceglie una **missione** (si può cambiare quando si vuole con ☰ o il tasto M).
2. La classe (anche 20-25 bambini) si divide in **fino a 6 squadre**: ogni squadra inquadra il QR con un tablet
   (o apre `tablet.html` e scrive il codice) e può scrivere i nomi dei suoi componenti.
3. Ogni squadra muove il suo esploratore sulla mappa. Il gruppo resta unito: chi si allontana troppo deve aspettare.
4. Quando una squadra arriva in un luogo nuovo è una **tappa per tutta la classe**: la LIM mostra la scheda con il
   monumento, e la domanda arriva su **tutti i tablet**. Ogni squadra risponde quando è pronta. **Non c'è nessun limite di
   tempo**: se la risposta è sbagliata arriva un aiuto e si riprova.
5. Nella squadra i **ruoli girano** a ogni tappa: chi guida l'esploratore, chi legge ad alta voce, chi tocca la risposta.
6. Quando tutte le squadre hanno risposto (o quando l'insegnante preme **Svela**) la risposta giusta si vede sulla LIM
   e la classe conquista il **timbro**. I timbri restano salvati sulla LIM per la lezione dopo.
7. Dai porti di Milazzo e Trapani si prende il **traghetto** per le Isole Eolie e le Egadi: sale a bordo tutta la classe.

### Missioni

- I tre capi della Trinacria · I nove capoluoghi · Templi, teatri e mosaici · Vulcani e montagne
- Arabi e Normanni · Natura e lavoro · Esplorazione libera (32 luoghi)

Sulla LIM: clic per la musica, **N** silenzio, **F** schermo intero, **M** missioni.

## Come è fatto

HTML + canvas, tutta la grafica è disegnata dal codice. La mappa usa i **confini ufficiali delle province**
(dati ISTAT, da [openpolis/geojson-italy](https://github.com/openpolis/geojson-italy), licenza CC BY 4.0),
trasformati in caselle da `tools/genera_mappa.py`.

- `index.html` + `js/sicilia.js`: la LIM (mappa, schede, missioni).
- `tablet.html` + `js/tablet.js`: il tablet di una squadra.
- `js/monumenti.js`: i monumenti di ogni luogo, disegnati con il codice.
- `js/luoghi.js`: luoghi, testi, domande e missioni (per aggiungere un luogo basta aggiungerlo qui).
- `data/sicilia.js`: la mappa generata.

La connessione è diretta tra i browser (WebRTC con [PeerJS](https://peerjs.com)); il QR usa
[qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator). Serve internet su tutti i dispositivi:
in alcune reti molto chiuse (per esempio quelle di certe scuole) la connessione potrebbe non funzionare.
