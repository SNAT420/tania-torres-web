# Tania Torres | Asesora Inmobiliaria

Sitio web de Tania Torres, asesora inmobiliaria en Guadalajara y zona metropolitana.

- Página estática en un solo archivo: `index.html`
- Datos (propiedades, opiniones y configuración) en Firebase Firestore
- Cada cambio que se sube a la rama `main` se publica solo en Vercel

## Panel privado (`/panel`)

- Prospectos por etapa, citas con botón a Google Calendar y mensajes de Instagram y Facebook.
- Entra con la misma cuenta admin de Firebase (taniatorresvivar@gmail.com).
- Los mensajes llegan por ManyChat a `/api/manychat` y se guardan en Firestore (`inbox`).
- Variables en Vercel: `PANEL_WEBHOOK_TOKEN` y `FIREBASE_SERVICE_ACCOUNT`.

## Recorrido 3D (`/modelo3d?m=<modelo>`)

- Cada casa con 3D tiene un archivo en `modelos/<modelo>.json` con sus medidas: cuartos, puertas, ventanas, escalera, colores actuales y la propuesta de remodelación con muebles.
- El visor (`modelo3d.html` + `js/casa3d.js`) arma la casa en tiempo real con Three.js. Tiene los botones "Así está" / "Así podría quedar" y las vistas Fachada / Planta alta / Planta baja.
- Para mostrar el botón "Ver en 3D" en una propiedad hay dos formas: en el panel de admin, poner el nombre del archivo (sin `.json`) en el campo **Modelo 3D**, o agregar la propiedad en `modelos/propiedades.json` (id de Firestore → modelo). A las propiedades vendidas no se les muestra.
- Modelos actuales: `la-arboleda-magenta`, `viande-tlaquepaque` (departamento), `tierra-residencial-zapopan` (3 niveles + roof garden) y `casa-tonala-2rec` (aún sin publicar).
- Tipos y extras: `"tipo": "departamento"`, `modos` (nombres de los botones), `balcones`, `escaleras` (una por nivel), `barandales`, `fachada.paneles` (piedra, color, madera), `azotea.tipo: "roofGarden"` con `cuarto` y `pergola`, aberturas `ventanal`, y muebles como `litera`, `lavadero`, `asador`, `camastro`, `mesaExterior`.
- Medidas en metros. `x` se mide desde la izquierda viendo la casa desde la calle, `z` desde la banqueta hacia el fondo.
- Si las medidas son aproximadas, deja `"aproximado": true` para que el visor lo diga.
- Extras opcionales del JSON: `auto` (coche en la cochera), `fachada.marquesina` y `fachada.listones` (detalles de la fachada renovada), y `abre: "+" | "-"` en cada puerta para el lado hacia donde abre.
- La calidad se ajusta sola: en computadora usa sombras de contacto (oclusión ambiental) y si el equipo va lento las apaga. Para forzarla: `&calidad=alta` o `&calidad=baja`.

## Mapa de casas

- En la sección de propiedades hay un selector **Lista | Mapa**. En compu la vista Mapa es dividida (lista a la izquierda, mapa a la derecha, enlazadas al pasar el cursor y al tocar); en celular el mapa ocupa la pantalla y la lista está a un toque. Los filtros de operación y precio son los mismos para las dos vistas.
- El detalle de cada casa tiene la sección **Ubicación** con un mapa chico y "Cerca de aquí"; al tocarlo se abre el mapa completo con esa casa.
- `/mapa-casas` es la página sola para compartir (bio de Instagram, grupos, pautas). Acepta `/mapa-casas?casa=<id>`. La página principal acepta `/?casa=<id>` (abre la casa) y `/?precio=<n>` (lo pone en la calculadora).
- Todo el mapa está en `js/mapa-casas.js` + `css/mapa-casas.css` y se carga solo al abrir la vista Mapa o al llegar a la sección Ubicación; MapLibre y los datos no bajan con la página.
- **Datos de ubicación (Firestore, `properties`)**: `lat`, `lng`, `ubicacionExacta`, `zonaId`, `municipio`, `tituloMapa`, `razones`, `razonesRevisadas`. Solo Albaterra y Tierra Residencial tienen pin exacto; las demás guardan el centro de su zona **ya desplazado** 300 a 600 m (zona aproximada de 1 km) y las casas del mismo desarrollo comparten `zonaId`. El punto real de esas casas va en la colección `ubicacionesPrivadas`, que solo el admin puede leer (`firestore.rules`). `mapa/ubicaciones.json` queda como respaldo para las casas que aún no tienen esos campos.
- En el panel, al agregar o editar una casa: mapa para poner el punto con un clic, "Mostrar ubicación exacta", elegir una zona existente, título en el mapa (sin el nombre del fraccionamiento) y las 3 razones con "Marcar como revisadas". Mientras `razonesRevisadas` sea false, la tarjeta muestra "Borrador". Ese código está en `js/panel-ubicacion.js` y solo se carga con el panel abierto.
- `mapa/lugares.json`: plazas, hospitales, universidades, aeropuerto, Centro, Periférico, Línea 3 y vialidades principales. `mapa/lugares-locales.json`: súper, primarias y secundarias, UMF del IMSS y centros de salud, y estaciones de Mi Macro Periférico y tren ligero alrededor de cada zona (OpenStreetMap). Al entrar solo se ven las casas; los lugares aparecen con zoom 13 o al tocar una casa.
- **Privacidad**: en las casas con zona aproximada no se muestran distancias menores a 1 km a ningún lugar; lo cercano se dice como "En la zona: …". El mapa base no muestra nombres de colonias ni fraccionamientos.
- Clics que salen del mapa en Vercel Analytics: "Mapa: WhatsApp", "Mapa: Ver casa" y "Mapa: Calcula tu mensualidad".
