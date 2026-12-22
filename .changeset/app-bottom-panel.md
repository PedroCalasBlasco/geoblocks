---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo panel inferior en el layout. `GBAppBottomPanel` sube desde abajo del contenido principal y es el sitio para una tabla de atributos, una serie temporal larga o un perfil.

- **Estados**: tiene tres, cerrado, abierto y plegado. Plegado, solo se ve su cabecera, como una pestaña en el borde.
- **Modos**: con `mode="push"` (por defecto) el mapa se encoge. Con `"overlay"`, lo tapa sin cambiarlo de tamaño.
- **Altura**: por defecto, el 40 % del contenedor. Con `resizable`, se cambia con un asa en su borde superior: arrastrando, con las flechas del teclado, Inicio para volver a la altura por defecto y Fin para ir al mínimo. Se mueve entre `minHeight` (120 px) y `maxHeight` (`'70%'`).
- **Teclado**: Escape cierra el panel si el foco está dentro.
- **`v-model`**: `open`, `collapsed` y `height`. Los dos últimos funcionan aunque no se enlacen.

`GBAppShell` lo integra con el slot `#bottom`, el slot `#bottom-header` (pestañas o acciones propias) y estas props:

- `bottomOpen`, `bottomCollapsed` y `bottomHeight`, las tres con `v-model`;
- `bottomResizable`, `bottomMinHeight` y `bottomMaxHeight`;
- `bottomMode`, `bottomLabel`, `bottomCloseButton` y `bottomCollapsible`;
- `bottomSpan`: con `'main'` (por defecto), el panel llega hasta el detalle si este tiene ancho fijo; con `'full'`, ocupa todo el ancho y el detalle se acorta por encima.

En móvil, el panel inferior sube en el mismo panel que las secciones, con su título y su botón de cerrar, pero sin plegarse. Gana el último que se abre: abrir una sección cierra el panel inferior (`update:bottomOpen` con `false`), y abrir el panel inferior cierra la sección (`update:activeSection` con `null`).

Nuevos tipos: `AppBottomPanelProps`, `AppBottomPanelEmits`, `AppBottomPanelSlotProps`, `AppBottomPanelSpan` y `AppBottomPanelMaxHeight`.
