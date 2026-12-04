# ADR 0002 — Prefijo GB

- **Estado**: Aceptada
- **Fecha**: 2026-12-04
- **Modifica**: la sección 2 (Prefijos) de [ADR 0000](0000-estructura-paquete.md)

## Contexto

- El prefijo `AS` que fijó el ADR 0000 no tiene relación con el nombre del paquete, GeoBlocks.
- **El paquete todavía no está publicado**, así que nadie lo consume: es el momento en que el cambio cuesta menos.

## Decisión

Todo el prefijo pasa a **GB** (de GeoBlocks), sin alias de compatibilidad:

| Qué                                                                | Antes                     | Ahora                     |
| ------------------------------------------------------------------ | ------------------------- | ------------------------- |
| Componente que depende del mapa (va sobre él o necesita su estado) | `ASMap*`                  | `GBMap*`                  |
| Resto de componentes                                               | `AS*`                     | `GB*`                     |
| Variables CSS (tokens)                                             | `--as-*`                  | `--gb-*`                  |
| Clases CSS, incluidas las de tema                                  | `as-*`, `.as-dark`...     | `gb-*`, `.gb-dark`...     |
| Atributos internos                                                 | `data-as-*`               | `data-gb-*`               |
| Claves de inyección e ids internos                                 | `'as-theme'`, `__as-*`... | `'gb-theme'`, `__gb-*`... |

Lo demás del ADR 0000 sigue igual: los composables (`use*`, `provide*`) y los tipos (`<Nombre>Props`) no llevan prefijo, y la regla sobre los `GBMap*` que resulten útiles fuera del mapa se mantiene.

## Consecuencias

- Es un cambio incompatible: cambian los nombres de todos los componentes exportados, el tipo `ASMapProps` (ahora `GBMapProps`), las clases y los tokens. Se publica como `minor` mientras el paquete sea 0.x, avisándolo en el changeset.
- Un proyecto que personalice el tema tiene que renombrar sus variables `--as-*` a `--gb-*`.
