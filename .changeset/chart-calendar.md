---
'@pedrocalasblasco/geoblocks': minor
---

`GBChart` gana un calendario de calor con la prop `calendar`: cada punto es un día y su casilla toma el color de su serie (para colorear por tramos de valor, una serie por tramo).

- **Forma**: un año por fila, con las semanas en columnas, los días de la semana hacia abajo y una línea entre meses. `orient: 'vertical'` pone cada año en una columna, para pantallas estrechas; `'auto'` (por defecto) elige la que deja las casillas más grandes.
- **Años**: `startMonth` (1–12) fija el mes con el que empieza cada fila, p. ej. 10 para años hidrológicos; `firstDay`, el primer día de la semana (por defecto, el del idioma).
- **Lo común**: tooltip de cada casilla, leyenda (que oculta una serie), tramas, exportación, tabla de datos, CSV, descripción accesible, teclado y sincronización funcionan igual que en el resto de gráficas. Un único panel, sin zoom ni anotaciones; las bandas (`range`) se omiten con un aviso.
- **Motores**: ECharts con su calendario nativo y Chart.js con un plugin propio, a partir de la misma geometría, para que salgan iguales.
