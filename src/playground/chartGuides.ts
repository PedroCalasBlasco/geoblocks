import type { EntryGuide } from './propTypes'

/**
 * Para qué sirven las gráficas de dominio principales, escrito para quien las
 * usa (hidrólogos y técnicos de clima), con el caso de cada ejemplo del
 * playground contado como un caso real. Las cifras salen de los datos de
 * ejemplo (`utils/*Example.ts`): si cambian, hay que repasarlas aquí.
 */

export const HYDROGRAPH_GUIDE: EntryGuide = {
  purpose: {
    es: '¿Cuánto lleva el río ahora, cómo ha respondido a la lluvia y qué va a pasar en las próximas horas? Es la gráfica de trabajo en la vigilancia de avenidas.',
    en: 'How much is the river carrying now, how did it respond to the rain and what will happen in the next hours? It is the working chart of flood monitoring.',
  },
  uses: [
    {
      es: 'Seguimiento de avenidas en tiempo real (SAIH, centros de previsión): caudal o nivel observado frente a los umbrales de aviso.',
      en: 'Real-time flood monitoring (telemetry networks, forecasting centres): observed flow or stage against the alert thresholds.',
    },
    {
      es: 'Decidir un aviso comparando previsiones: un modelo determinista frente a un conjunto (EPS) con su incertidumbre.',
      en: 'Deciding on a warning by comparing forecasts: a deterministic model against an ensemble (EPS) with its uncertainty.',
    },
    {
      es: 'Ver la respuesta de la cuenca: el retraso entre el pico de lluvia y el pico de caudal.',
      en: 'Seeing the catchment response: the lag between the rainfall peak and the flow peak.',
    },
    {
      es: 'Explotación de embalses en crecida: entrada, salida, volumen y nivel para seguir la laminación.',
      en: 'Reservoir operation during floods: inflow, outflow, volume and level to follow the flood routing.',
    },
  ],
  scenario: {
    es: 'Una crecida en una estación de aforo, con 48 h observadas y 72 h de previsión. Una primera tanda de lluvia subió el caudal hasta 96 m³/s, por encima del umbral amarillo (90), y ahora baja (53 m³/s en la línea «ahora»). Pero acaba de caer una segunda tanda y se espera más lluvia: Harmonie lleva el pico de mañana a unos 200 m³/s, por encima del rojo (180), y el EPS lo deja en 175 de mediana, con un p10–p90 de 146 a 213. La pregunta del técnico: ¿aviso naranja o rojo, y para cuándo?',
    en: 'A flood at a gauging station, with 48 h observed and 72 h of forecast. A first burst of rain raised the flow to 96 m³/s, above the yellow threshold (90), and it is now falling (53 m³/s at the "now" line). But a second burst has just fallen and more rain is expected: Harmonie takes tomorrow\'s peak to about 200 m³/s, above red (180), and the EPS gives a median of 175, with a p10–p90 from 146 to 213. The forecaster\'s question: orange or red warning, and for when?',
  },
  reading: [
    {
      es: 'Arriba, la lluvia cuelga del eje invertido: así se ve a la vez la causa y la respuesta.',
      en: 'At the top, rain hangs from the inverted axis, so cause and response are seen together.',
    },
    {
      es: 'Trazo continuo, observado; discontinuo, previsto. Las bandas son la incertidumbre del conjunto (p10–p90, p25–p75).',
      en: 'Solid line, observed; dashed, forecast. The bands are the ensemble uncertainty (p10–p90, p25–p75).',
    },
    {
      es: 'Las líneas horizontales son los umbrales de aviso, con su color reservado.',
      en: 'The horizontal lines are the alert thresholds, in their reserved colours.',
    },
  ],
}

export const PRECIPITATION_GUIDE: EntryGuide = {
  purpose: {
    es: '¿Cuánto ha llovido, con qué intensidad y cuánto más va a caer? Es la gráfica del episodio de lluvia, antes de que llegue al río.',
    en: 'How much has it rained, how intensely, and how much more will fall? It is the chart of the rainfall event, before it reaches the river.',
  },
  uses: [
    {
      es: 'Vigilancia de episodios: intensidades (mm/h) frente a umbrales de lluvia intensa.',
      en: 'Event monitoring: intensities (mm/h) against heavy rain thresholds.',
    },
    {
      es: 'Acumulados del episodio, observado y previsto en una sola curva, frente a los umbrales de acumulado.',
      en: 'Event totals, observed and forecast in a single curve, against the accumulation thresholds.',
    },
    {
      es: 'Contrastar el pluviómetro con la precipitación areal de la cuenca y con varios modelos (WRF, ECMWF).',
      en: 'Checking the rain gauge against the catchment areal precipitation and several models (WRF, ECMWF).',
    },
  ],
  scenario: {
    es: 'Un episodio que empezó hace dos días: el pluviómetro (P. TR, cada 10 minutos) lleva unos 74 mm, con picos de casi 9 mm/h, y la precipitación areal de la cuenca (P. Areal, horaria) lo acompaña. Desde «ahora», WRF (3 días) y ECMWF (7 días) dicen cuánto más puede caer: cada acumulado previsto continúa el observado, así que se lee directamente el total esperado del episodio.',
    en: 'An event that started two days ago: the rain gauge (P. TR, every 10 minutes) has about 74 mm, with peaks of almost 9 mm/h, and the catchment areal precipitation (P. Areal, hourly) follows it. From "now", WRF (3 days) and ECMWF (7 days) say how much more may fall: each forecast total continues the observed one, so the expected event total is read directly.',
  },
  reading: [
    {
      es: 'Columnas, a la izquierda: intensidad (mm/h) o mm por intervalo (rate). Líneas, a la derecha: acumulados (mm).',
      en: 'Columns, on the left: intensity (mm/h) or mm per interval (rate). Lines, on the right: totals (mm).',
    },
    {
      es: 'Datos con pasos distintos (10 min, 1 h, 3 h) se comparan bien en mm/h; en mm por intervalo, cada barra depende de su paso.',
      en: 'Data with different steps (10 min, 1 h, 3 h) compare well in mm/h; in mm per interval, each bar depends on its step.',
    },
    {
      es: 'Con umbrales, el de intensidad va en el eje izquierdo y el de acumulado, en el derecho.',
      en: 'With thresholds, the intensity one goes on the left axis and the accumulation one on the right.',
    },
  ],
}

export const RESERVOIR_GUIDE: EntryGuide = {
  purpose: {
    es: '¿Cómo está el embalse comparado con otros años en esta misma fecha? Es la gráfica de la reserva de agua.',
    en: 'How is the reservoir compared with other years on this same date? It is the chart of water reserves.',
  },
  uses: [
    {
      es: 'Seguimiento de la reserva en organismos de cuenca y juntas de explotación.',
      en: 'Monitoring reserves in river basin authorities and operation boards.',
    },
    {
      es: 'Indicadores de escasez y sequía: llenado frente al histórico y al año anterior.',
      en: 'Scarcity and drought indicators: filling against history and the previous year.',
    },
    {
      es: 'Comunicación: el «estamos al X % frente al Y % de media» de los boletines y la prensa.',
      en: 'Communication: the "we are at X % against a Y % average" of bulletins and the press.',
    },
  ],
  scenario: {
    es: 'El Embalse de Valdeprado (inventado, 835 hm³), con lecturas semanales desde octubre de 2000. Cada año hidrológico va de octubre a septiembre: la línea marcada es el año en curso hasta hoy, sobre la banda gris del mínimo y el máximo de los años anteriores y su media. Se ve de un vistazo si este año va mejor o peor que lo normal, y cuánto queda hasta la capacidad.',
    en: "The Valdeprado Reservoir (made up, 835 hm³), with weekly readings since October 2000. Each hydrological year runs from October to September: the bold line is the current year up to today, over the grey band of the previous years' minimum and maximum and their mean. One glance tells whether this year is doing better or worse than normal, and how far it is from capacity.",
  },
  reading: [
    {
      es: 'Por encima de la media, año húmedo; cerca del borde inferior de la banda, situación de escasez.',
      en: 'Above the mean, a wet year; near the bottom of the band, a scarcity situation.',
    },
    {
      es: 'En % de la capacidad, los embalses de distinto tamaño se comparan entre sí.',
      en: 'As % of capacity, reservoirs of different sizes can be compared.',
    },
    {
      es: 'La leyenda da el último volumen y su llenado: la cifra del boletín.',
      en: 'The legend gives the latest volume and its filling: the bulletin figure.',
    },
  ],
}

export const SEASONAL_GUIDE: EntryGuide = {
  purpose: {
    es: '¿Va este año por encima o por debajo de lo normal para la época? Sitúa el valor de hoy dentro de la climatología del día.',
    en: "Is this year above or below normal for the season? It places today's value within the climatology of the day.",
  },
  uses: [
    {
      es: 'Seguimiento de la sequía hidrológica: caudal o nivel de hoy frente a los percentiles del mismo día.',
      en: "Hydrological drought monitoring: today's flow or stage against the percentiles of the same day.",
    },
    {
      es: 'Nieve, acuíferos (piezometría) o temperatura: cualquier variable con un ciclo anual marcado.',
      en: 'Snow, aquifers (piezometry) or temperature: any variable with a marked annual cycle.',
    },
    {
      es: 'Boletines hidrológicos: «el caudal está en el percentil 25 para la época».',
      en: 'Hydrological bulletins: "flow is at the 25th percentile for the season".',
    },
  ],
  scenario: {
    es: 'Los caudales diarios del Río Valdeprado en Puente Alto (inventado) desde octubre de 2000. Hoy, 31 de diciembre, lleva unos 10,5 m³/s, cuando la mediana de esta fecha en años anteriores ronda los 14: está en la banda baja, hacia el percentil 25. Hace un año llevaba 21 m³/s. Es el típico arranque de invierno seco que conviene vigilar.',
    en: 'Daily flows of the Valdeprado River at Puente Alto (made up) since October 2000. Today, 31 December, it carries about 10.5 m³/s, while the median for this date in previous years is around 14: it is in the low band, near the 25th percentile. A year ago it carried 21 m³/s. The typical dry start of winter worth watching.',
  },
  reading: [
    {
      es: 'Bandas de percentiles de los años anteriores (por defecto, p10–p90 y p25–p75) y la mediana; la línea marcada, el año en curso.',
      en: 'Percentile bands of the previous years (p10–p90 and p25–p75 by default) and the median; the bold line, the current year.',
    },
    {
      es: 'Por debajo de p10, valores excepcionalmente bajos para la época; por encima de p90, excepcionalmente altos.',
      en: 'Below p10, exceptionally low values for the season; above p90, exceptionally high.',
    },
    {
      es: 'La escala logarítmica deja ver los estiajes sin que las avenidas los aplasten.',
      en: 'The log scale shows low flows without floods squashing them.',
    },
  ],
}

export const ANOMALY_GUIDE: EntryGuide = {
  purpose: {
    es: '¿Cuánto se separa cada mes o cada año de su normal? Es la gráfica del balance climático y de las tendencias.',
    en: 'How far is each month or year from its normal? It is the chart of climate balances and trends.',
  },
  uses: [
    {
      es: 'Balances climáticos mensuales y anuales: «noviembre, un 90 % más seco de lo normal».',
      en: 'Monthly and annual climate balances: "November, 90 % drier than normal".',
    },
    {
      es: 'Ver el calentamiento o una racha seca con una media móvil.',
      en: 'Seeing warming or a dry spell with a running mean.',
    },
    {
      es: 'Contexto de una sequía o de un año extremo frente al periodo de referencia (p. ej. 1991–2020).',
      en: 'Context for a drought or an extreme year against the reference period (e.g. 1991–2020).',
    },
  ],
  scenario: {
    es: 'Una estación inventada. En temperatura, la media de cada año desde 1961 frente a una normal de 15,4 °C: las barras azules dominan al principio y las rojas al final (16,4 °C en 2025), el calentamiento a simple vista. En precipitación, cada mes desde 2016 frente a su normal mensual: octubre de 2026 dejó 100 mm (normal, 70) y noviembre solo 5,7 (normal, 60).',
    en: "A made-up station. In temperature, each year's mean since 1961 against a normal of 15.4 °C: blue bars dominate at the start and red ones at the end (16.4 °C in 2025), warming at a glance. In precipitation, each month since 2016 against its monthly normal: October 2026 left 100 mm (normal 70) and November only 5.7 (normal 60).",
  },
  reading: [
    {
      es: 'Cada barra sale de la normal (el cero). El color dice el sentido según la variable: más calor, rojo; más lluvia, azul.',
      en: 'Each bar starts from the normal (zero). The colour gives the direction for the variable: warmer, red; wetter, blue.',
    },
    {
      es: 'En precipitación, el % de la normal compara meses lluviosos y secos en la misma escala.',
      en: 'For precipitation, % of normal compares wet and dry months on the same scale.',
    },
    {
      es: 'La media móvil (p. ej. de 12 meses) quita el ruido y deja la tendencia.',
      en: 'The running mean (e.g. 12 months) removes noise and leaves the trend.',
    },
  ],
}

export const FLOW_DURATION_GUIDE: EntryGuide = {
  purpose: {
    es: '¿Qué caudal se puede esperar durante qué parte del tiempo? Resume el régimen de un río en una curva.',
    en: "What flow can be expected for what part of the time? It sums up a river's regime in one curve.",
  },
  uses: [
    {
      es: 'Caudales ecológicos y concesiones: el caudal disponible el 90 o el 95 % del tiempo (Q90, Q95).',
      en: 'Environmental flows and water rights: the flow available 90 or 95 % of the time (Q90, Q95).',
    },
    {
      es: 'Aprovechamientos hidroeléctricos: dimensionar el caudal de diseño de una central.',
      en: 'Hydropower: sizing the design flow of a plant.',
    },
    {
      es: 'Comparar periodos (antes y después de una presa), años secos y húmedos o estaciones vecinas.',
      en: 'Comparing periods (before and after a dam), dry and wet years or neighbouring stations.',
    },
  ],
  scenario: {
    es: 'Los caudales diarios de la estación inventada de GBSeasonalChart desde octubre de 2000. El 10 % del tiempo se superan unos 26 m³/s (Q10, aguas altas), la mitad del tiempo unos 6,8 (Q50) y el 90 % del tiempo unos 1,9 (Q90, el caudal de estiaje garantizado). Para comparar, el año más seco (2001-02) y el más húmedo (2016-17).',
    en: 'Daily flows of the made-up GBSeasonalChart station since October 2000. About 26 m³/s are exceeded 10 % of the time (Q10, high water), about 6.8 half the time (Q50) and about 1.9 90 % of the time (Q90, the guaranteed low flow). For comparison, the driest year (2001-02) and the wettest (2016-17).',
  },
  reading: [
    {
      es: 'En X, el % del tiempo en que se iguala o supera cada caudal; a la izquierda, avenidas; a la derecha, estiaje.',
      en: 'On X, the % of the time each flow is equalled or exceeded; on the left, floods; on the right, low flows.',
    },
    {
      es: 'Una curva tendida (poca pendiente) es un río regulado o con mucho aporte subterráneo; una curva empinada, un río torrencial.',
      en: 'A flat curve is a regulated river or one with large groundwater input; a steep curve, a flashy river.',
    },
    {
      es: 'El eje logarítmico es el de los manuales: sin él, las avenidas aplastan el resto de la curva.',
      en: 'The log axis is the textbook one: without it, floods squash the rest of the curve.',
    },
  ],
}
