# Esploratori di Sicilia

Gioco didattico per la **4ª e la 5ª primaria**: la classe esplora la Sicilia su una mappa vera e impara geografia e storia.

**Gioca:** https://gonzalodecastro.github.io/scuolar/ (sulla LIM o su un computer collegato al proiettore)

## Come si gioca

1. L'insegnante apre la pagina sulla LIM e sceglie una **missione** (si può cambiare quando si vuole con ☰ o il tasto M).
2. La classe si divide in **fino a 4 squadre**: ogni squadra inquadra il QR con un tablet (o apre `tablet.html` e scrive il codice).
3. Ogni squadra muove il suo esploratore sulla mappa. Il gruppo resta unito: chi si allontana troppo deve aspettare.
4. Arrivati in un luogo, la LIM mostra la **scheda** con un'informazione di geografia o di storia e la squadra risponde
   a una domanda sul tablet. **Non c'è nessun limite di tempo**: se la risposta è sbagliata arriva un aiuto e si riprova.
5. Ogni risposta giusta conquista un **timbro** per tutta la classe. I timbri restano salvati sulla LIM per la lezione dopo.
6. Dai porti di Milazzo e Trapani si prende il **traghetto** per le Isole Eolie e le Egadi: sale a bordo tutta la classe.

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
- `js/luoghi.js`: luoghi, testi, domande e missioni (per aggiungere un luogo basta aggiungerlo qui).
- `data/sicilia.js`: la mappa generata.

La connessione è diretta tra i browser (WebRTC con [PeerJS](https://peerjs.com)); il QR usa
[qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator). Serve internet su tutti i dispositivi:
in alcune reti molto chiuse (per esempio quelle di certe scuole) la connessione potrebbe non funzionare.
