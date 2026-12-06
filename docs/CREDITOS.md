# Créditos y licencias de terceros

Tracking no usa servidores propios ni librerías externas en tiempo de ejecución, salvo lo que se lista aquí,
que va **copiado dentro del repositorio** (funciona sin conexión).

| Qué | Dónde | Origen | Licencia |
|---|---|---|---|
| Fotos de ejercicios (2 por ejercicio, pasadas a WebP de 400 px) | `img/ex/` | [free-exercise-db](https://github.com/yuhonas/free-exercise-db) | Unlicense (dominio público) |
| Banco de fotos de ejercicios (~650 ejercicios, WebP de 300 px; v3.6.0) | `img/bank/`, `exercise-bank.js` | [free-exercise-db](https://github.com/yuhonas/free-exercise-db) | Unlicense (dominio público) |
| Mapa interactivo (Leaflet 1.9.4) | `vendor/leaflet/` | [Leaflet](https://leafletjs.com) | BSD-2-Clause (`vendor/leaflet/LICENSE.txt`) |
| Teselas del mapa | se descargan al mirar el mapa | [OpenStreetMap](https://www.openstreetmap.org/copyright) | © colaboradores de OpenStreetMap, ODbL |

- La tabla que une cada ejercicio del catálogo con sus fotos está en `exercise-images.js`. Todos tienen foto:
  `elevacion-lateral-maquina` y `prensa-unilateral` usan la más parecida del banco (`NEAR`).
- El banco (`exercise-bank.js` e `img/bank/`) se genera con `python3 tools/build-exercise-bank.py <carpeta>` (necesita
  Pillow y una copia de free-exercise-db). No se edita a mano. Los ejercicios de Hevy se emparejan por nombre (inglés o
  español) con `exercise-bank-match.js`.
- Mapa: el servidor de OpenStreetMap ve la zona que miras; tus recorridos y tu ubicación no salen del móvil. Solo se
  guardan en caché las teselas que ya has visto (máximo 2000), sin descargas masivas, como pide su política de uso.
