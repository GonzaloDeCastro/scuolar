# Pampa Salvaje · Modo paseo

Juego para jugar en grupo: una pantalla grande (compu o tele) muestra el mapa de Pampa Salvaje y un QR.
Hasta **4 jugadores** lo escanean con el celular y cada uno maneja a su guardián y su compañero (Perro, Gato o Cotorra).

**Jugar:** https://gonzalodecastro.github.io/scuolar/ (en la pantalla grande)

## Cómo se juega

- La pantalla grande abre la página y muestra el QR con un código de 4 letras.
- Cada jugador escanea, escribe su nombre y elige compañero. Si el QR no anda, entrá a `control.html` y escribí el código.
- En el celular: círculo para moverse, **A** para hablar con la gente, **B** (mantener) para correr y botones de gestos.
- El grupo no se puede separar: la cámara sigue a todos y el que se aleja demasiado tiene que esperar.
- En el pasto alto a veces asoma un animal: cada jugador lleva la cuenta de cuántos vio.
- Si se corta un celular o se recarga la pantalla, todos vuelven solos a su lugar.
- En la pantalla grande: clic para la música, **N** silencio, **F** pantalla completa.

## Cómo está hecho

HTML + canvas, todo el arte dibujado por código (`js/arte.js`, el mismo de Pampa Salvaje).
La conexión es directa entre navegadores (WebRTC con [PeerJS](https://peerjs.com)) y el QR se genera con
[qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator). Hace falta internet en todos los
dispositivos; en algunas redes muy cerradas (de empresa o escuela) puede no conectar.

- `index.html` + `js/paseo.js`: la pantalla grande (la "sala").
- `control.html` + `js/control.js`: el control en el celular.
- `js/jugadores.js`: colores y datos compartidos.

Próxima etapa: batalla cooperativa por turnos, todos juntos contra una amenaza, con un rol por animal.
