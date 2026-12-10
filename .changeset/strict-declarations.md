---
'@pedrocalasblasco/geoblocks': patch
---

Los `.d.ts` publicados compilan en proyectos sin `skipLibCheck`. `GBMenu`, `GBDatePicker`, `GBDateRangePicker`, `GBMapAddressSearch`, `GBMapGoToCoordinates`, `GBHydrographChart` y `GBPrecipitationChart` metían en su tipo la instancia entera de un componente hijo, con errores (`event` duplicado, `GlobalComponents`, `nextTick`) e imports de `@vue/reactivity`. `ensureCogProtocol` ya no devuelve el módulo de `@geomatico/maplibre-cog-protocol`, para que su tipo no exija tener instalada esa dependencia opcional.
