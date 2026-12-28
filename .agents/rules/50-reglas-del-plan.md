---
trigger: always_on
description: Propio del proyecto. Rige al planificar, iniciar o terminar tareas de desarrollo: plan único, módulos, fases y puntos, estados, verificación y autorización.
---

# 50: Reglas del plan

## 50.1: Fuente única

50.1.1 DEBE: llevar el plan de trabajo solo en `.agents/docs/plan.md`, sin planes paralelos en otros archivos.
   - Excepto: las propuestas abiertas en `.agents/docs/propuestas/`, que detallan un punto ya incluido en el plan y se eliminan al cerrarse (capítulo 6).

50.1.2 DEBE: estructurar el plan en módulos (`X.`, la función que se entrega), fases (`X.Y.`, el hito verificable que entrega una capacidad) y puntos (`X.Y.Z`, la tarea atómica ejecutable en código y verificable de forma aislada).

50.1.3 DEBE: iniciar el plan con el esqueleto andante como módulo 1 y definir cada módulo siguiente como una función de extremo a extremo, nunca como una capa técnica.
   - Excepto: el diseño visual (UI): tipografía, estilos y aspecto de las pantallas, que va en un módulo propio y avanza en paralelo; el frontend funcional de cada función sigue en su módulo.
   - Excepto: el despliegue y la infraestructura (VPS, Docker y respaldos externos), que pueden ir en un módulo propio al final, siempre que el esqueleto ya corra en local en modo producción.

50.1.4 DEBE: anteponer `Plan` al citar cualquier módulo, fase o punto del plan (ej. `Plan 2.1.1`, `Plan 2.1`).

## 50.2: Estados y verificación

50.2.1 DEBE: definir para cada punto un criterio de verificación objetivo: una prueba, un comando o un resultado observable.

50.2.2 DEBE: marcar cada punto como `[ ]` pendiente, incluso mientras está en curso, `[x]` completado o `[D]` deprecado por una decisión aprobada. Al marcar `[D]`, conservar el número, el texto y la evidencia de verificación disponible, y enlazar debajo la decisión que lo deprecó.

50.2.3 DEBE: al iniciar un punto, confirmar que su criterio sigue vigente y ajustarlo en el plan si cambió el alcance.

50.2.4 DEBE: al terminar un punto, marcarlo `[x]` y citar debajo la prueba o el comando que lo verificó y la fecha.

50.2.5 Prohibido: marcar un punto `[x]` sin ejecutar su verificación.

## 50.3: Autorización

50.3.1 Prohibido: iniciar un punto, agregar puntos o replanificar sin orden o confirmación explícita del usuario. Sus ideas, opiniones y preguntas no son órdenes.
