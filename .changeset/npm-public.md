---
'@pedrocalasblasco/geoblocks': patch
---

El paquete se publica en el registro público de npm. Los motores de mapas y gráficas pasan a ser `peerDependencies` opcionales (`peerDependenciesMeta`): npm sigue sin instalarlos, pero ahora avisa si el proyecto instala una versión incompatible.
