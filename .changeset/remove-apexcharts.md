---
'@pedrocalasblasco/geoblocks': minor
---

Las gráficas dejan de admitir ApexCharts: `GBChart`, `GBHydrographChart` y `GBPrecipitationChart` funcionan con ECharts (por defecto) o Chart.js. ApexCharts necesitaba licencia comercial para muchas organizaciones y no permitía redistribuirlo dentro de otro producto.

⚠️ `ChartLibrary` ya solo acepta `'echarts' | 'chartjs'`. Si usabas `chart-library="apexcharts"`, cámbialo por `"echarts"` o `"chartjs"` (los props son los mismos) y desinstala `apexcharts`. Si usabas `nativeOptions` con ApexCharts, tendrás que reescribirlo para el motor nuevo.
