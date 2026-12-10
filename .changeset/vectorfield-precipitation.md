---
'@pedrocalasblasco/geoblocks': minor
---

Las capas `'vectorfield'` pintan lluvia y nieve con `style.precipitation`: gotas o copos que caen donde una banda de intensidad dice que precipita (`band`, `range`), inclinados por el viento de cada punto. Dos aspectos (`look: 'rain' | 'snow'`) y una cota de nieve (`snow: { band, below }`) que decide en cada punto si llueve o nieva, con `color`, `density` y `speed`. Con movimiento reducido, `animations="off"`, en pausa o al exportar se pinta parada. Nuevos tipos `PrecipitationStyle`, `PrecipitationLook` y `PrecipitationSnowLine`, y textos `legend.rain` y `legend.snow`.
