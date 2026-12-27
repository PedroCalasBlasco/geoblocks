---
'@pedrocalasblasco/geoblocks': minor
---

`GBChart` gana coordenadas polares con la prop `polar`: las categorías del eje X alrededor del círculo (la primera arriba, en el sentido de las agujas del reloj) y el primer eje Y como radio, como en una rosa de vientos.

- **Qué dibuja**: barras; las series con el mismo `stack` se apilan hacia fuera y, sin él, cada una ocupa su parte del sector. Un único panel, sin zoom ni anotaciones; las series que no son barras se omiten con un aviso.
- **Centro**: `polar: { centerLabel, hole }` escribe un texto en el centro (cada `\n` empieza una línea) y deja un hueco, en fracción del radio (0,26 por defecto con texto; 0 sin él).
- **Lo común**: tooltip, leyenda, tramas, exportación, tabla de datos, CSV y descripción accesible funcionan igual que en cartesianas, y también `showCursor` y la sincronización.
- **Motores**: ECharts con su sistema polar y Chart.js con un plugin propio, a partir de la misma geometría, para que salgan iguales.
