# Medianoche

Cuenta regresiva de Año Nuevo con una escena 3D en Canvas, fuegos animados y un panel remoto. El reloj usa la medianoche de Costa Rica, UTC−6.

## Ejecutar

Se necesita Node.js 20 o superior.

~~~sh
npm ci
npm start
~~~

Abrí http://localhost:3000 para la pantalla y http://localhost:3000/control para el panel. El servidor imprime un token temporal en la terminal si no se configura `CONTROL_TOKEN`. Ingresá ese token en el panel.

Para fijar el token, definí `CONTROL_TOKEN` con un secreto largo y aleatorio antes de iniciar. Por ejemplo, en PowerShell:

~~~powershell
$env:CONTROL_TOKEN = "tu-secreto-largo-y-aleatorio"
npm start
~~~

## Usar el teléfono y el televisor

Ambos dispositivos deben abrir la misma dirección del servidor. En una red local, usá la IP del equipo que ejecuta Node, por ejemplo `http://192.168.1.20:3000`. Permití el puerto en el firewall de esa red. Abrí `/` en la pantalla y `/control` en el teléfono. Para acceso desde Internet, alojá el servidor detrás de HTTPS con soporte para conexiones SSE de larga duración.

El panel permite seleccionar y subir pistas, cambiar volumen, pausar, lanzar fuegos y ajustar la calidad. Los cambios llegan a las pantallas mediante eventos enviados por el servidor. Las pistas admitidas son WAV, MP3, OGG y M4A de hasta 20 MB. Se guardan junto con el estado en `data/`. Configurá `DATA_DIR` para usar un volumen persistente. Ejecutá una sola instancia del servidor con este almacenamiento.

El navegador puede bloquear el audio automático. Si aparece «Activar sonido», tocá ese botón una vez en cada pantalla. Revisá también el volumen y la salida de audio del dispositivo. Una pantalla que suspenda la pestaña puede retrasar la reproducción. El panel no puede saltarse los permisos del navegador.

## Escena y medianoche

La esfera y sus anillos se proyectan desde coordenadas 3D. Se pueden girar arrastrando. La escena adapta su detalle a equipos lentos y respeta la preferencia de movimiento reducido. Al tocar el cielo se lanzan fuegos. Durante el primer minuto del año aparece «¡Feliz Año Nuevo!» y se lanza la celebración. Si está seleccionada la pista incluida, se sincroniza desde el inicio de la medianoche.

## Música incluida

«Auld Lang Syne», arreglo para guitarra de Felix Horetzky, Nº 31 de *60 National Airs of Different Nations*, publicado por Chappell en torno a 1840. La partitura histórica es de dominio público. La transcripción de Mutopia está identificada como dominio público y se conserva aquí como MIDI de referencia.

- Partitura y transcripción: https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1121
- Referencia bibliográfica: https://www.digitalguitararchive.com/2013/02/horetzky-works/
- Archivo de referencia: `score/horetzky31.mid`

El WAV incluido se sintetizó localmente a partir de ese MIDI con un instrumento pulsado. Para regenerarlo, ejecutá `npm run render:music` después de `npm ci`.

## Verificación

~~~sh
npm test
~~~

Las pruebas cubren autenticación, cambios de estado, eventos en vivo, subida y lectura parcial de audio. El repositorio incluye una acción de GitHub para ejecutarlas.

## Despliegue

El proyecto incluye un Dockerfile y funciona con cualquier alojamiento que ejecute Node. Configurá `PORT`, `CONTROL_TOKEN` y un volumen persistente para `DATA_DIR`. GitHub Pages por sí solo no ejecuta el servidor de sincronización. Protegé el token y usá HTTPS si exponés el servicio a Internet. Las pantallas y las pistas son públicas para quienes tengan acceso a la dirección del servidor.

## Versión GitHub Pages

La carpeta `site/` contiene la versión estática para GitHub Pages. La pantalla está en la raíz y el panel en `control.html`. El flujo de Pages publica esa carpeta al actualizarla.

Para vincular dispositivos, abrí **Vincular** en la pantalla y copiá el enlace al teléfono. El panel conecta directamente con la pantalla mediante WebRTC y el servicio de señalización PeerJS Cloud. El código funciona como una clave de acceso, así que compartilo solo con quien deba controlar la pantalla. La pantalla debe permanecer abierta y conectada. Las redes que bloquean conexiones entre pares pueden requerir un servidor TURN propio o la versión Node.

Las pistas enviadas se guardan en el navegador de la pantalla mediante IndexedDB. Se pueden perder si se borran los datos del navegador. GitHub Pages no ejecuta el servidor Node de la versión original.

## Pantalla publicada

La versión de Pages muestra un árbol animado, fuegos y nieve. **Vincular** abre un QR que lleva al panel ya conectado. La pantalla debe seguir abierta.

La pista aportada «El Año Viejo» queda seleccionada para medianoche en la versión Pages. Se puede cambiar o quitar desde el panel. Activá el sonido en la pantalla antes del evento si el navegador lo solicita.

## Spotify Connect en el panel

El panel permite buscar canciones y controlar la reproducción en un dispositivo Spotify Connect de tu cuenta. Spotify reproduce en ese dispositivo de forma independiente de la pantalla de celebración. Para la pista automática de medianoche, usá un archivo de audio autorizado en la sección Música.

1. En el [Dashboard de Spotify](https://developer.spotify.com/dashboard), registrá una aplicación de Web API y agregá `https://jordyretana.github.io/medianoche/control.html` como Redirect URI exacta.
2. En **Configuración inicial** del panel, guardá el Client ID público. No ingresés el Client Secret.
3. Tocá **Conectar Spotify** y autorizá tu cuenta. En modo de desarrollo, agregá la cuenta autorizada a los usuarios de la aplicación si corresponde.
4. Abrí Spotify en un dispositivo compatible con una cuenta Premium, actualizá los dispositivos y buscá una canción. Elegí **Reproducir** para enviarla al dispositivo.

La sesión de autorización se guarda solo en la pestaña del panel. Si cerrás la pestaña, puede ser necesario conectar de nuevo. Los controles requieren acceso a la API de Spotify y un dispositivo disponible.

## Pantallas antiguas

La pantalla selecciona automáticamente una vista ligera si faltan funciones del navegador. En esa vista, **Probar sonido** reproduce unos segundos de la pista y **Vincular teléfono** abre el QR. La vinculación necesita WebRTC, acceso a Internet y un contexto seguro con generación aleatoria. Si el televisor carece de estas funciones, usá un dispositivo HDMI con navegador actualizado.

Los navegadores pueden bloquear la reproducción automática después de una espera o recarga. Probá el sonido en la pantalla antes de medianoche y mantené la página abierta. El navegador y el volumen del televisor siguen determinando si se escucha.

El panel permite guardar enlaces de YouTube y Spotify como accesos externos. La reproducción automática en la pantalla utiliza archivos de audio incluidos o subidos al navegador de la pantalla. Los enlaces externos se abren en sus servicios y no conectan cuentas de Spotify.

El archivo de audio incluido en `site/` es público junto con el sitio. Las imágenes WebP del árbol se usan en el modo de bajo consumo.
