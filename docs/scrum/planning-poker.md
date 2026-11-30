# Planning Poker — Estimación de historias de usuario

> **Qué es:** técnica de estimación del equipo. Cada integrante vota en secreto cuántos puntos de esfuerzo cree que cuesta una historia; se muestran todos los votos a la vez y, si hay diferencias grandes, quien votó más alto y más bajo explican sus razones y se vota de nuevo hasta llegar a un acuerdo.
> **Para qué sirve:** que la estimación sea del equipo y no de una sola persona, y descubrir riesgos antes de empezar a programar.

## 1. Reglas del equipo

| Regla | Detalle |
|---|---|
| Escala | Fibonacci: **1, 2, 3, 5, 8, 13** (si una historia pasa de 13, se parte en historias más pequeñas) |
| Qué se estima | Esfuerzo total de la historia: backend + base de datos + frontend + pruebas |
| Qué mide un punto | Esfuerzo **relativo** (comparar contra una historia ya conocida), no horas |
| Quién vota | Los 3 integrantes: Andrés Fernández, Javier Sepúlveda, Oscar Ruiz |
| Cómo se vota | Todos a la vez, sin mirar al compañero (cartas físicas, o una votación simultánea en el chat) |
| Cuándo se acepta | Cuando todos votan igual o con un solo escalón de diferencia; si no, se discute y se repite (máximo 3 rondas) |
| Quién facilita | Una persona distinta en cada sesión (rota) |

## 2. Historias de referencia

Se usan como "regla de medir" para comparar las demás:

| Referencia | Puntos | Por qué |
|---|---|---|
| **HU04** — Buscar y filtrar proveedores | **3** | Solo lectura con filtros y paginación. Sin transacciones ni reglas de negocio complejas. |
| **HU03** — Registrar proveedor con NIT único | **5** | Alta con validaciones, regla de unicidad y un Stored Procedure. Es el CRUD "típico". |
| **HU08** — Descuento automático al iniciar producción | **13** | Núcleo del sistema: Stored Procedure con bloqueo pesimista, varias tablas y manejo de errores. |

## 3. Hoja de estimación — HU16 a HU30

Las historias **HU16 a HU27** describen funcionalidad que ya estaba construida y se documentó de forma retroactiva (Sprints 5 y 6). Las historias **HU28 a HU30 están pendientes**: se estiman antes de construirlas (Sprint 7). La columna **Estimación inicial** es una propuesta razonada por comparación con las referencias; **debe confirmarse con el equipo** en una sesión real de planning poker (sección 5).

| HU | Historia | Estimación inicial | Voto Andrés | Voto Javier | Voto Oscar | **Puntos finales (equipo)** |
|---|---|---|---|---|---|---|
| HU16 | Registrar compra a proveedor e ingresar stock | 8 | 8 | 8 | 8 | **8** |
| HU17 | Consultar compras y su detalle | 3 | 3 | 3 | 3 | **3** |
| HU18 | Gestionar materias primas | 5 | 5 | 5 | 5 | **5** |
| HU19 | Administrar recetas BOM | 5 | 5 | 5 | 5 | **5** |
| HU20 | Mantener y cerrar la sesión de forma segura | 5 | 5 | 5 | 5 | **5** |
| HU21 | Bloquear la cuenta tras intentos fallidos | 3 | 3 | 3 | 3 | **3** |
| HU22 | Editar los datos de un proveedor | 3 | 3 | 3 | 3 | **3** |
| HU23 | Buscar y filtrar pedidos | 3 | 3 | 3 | 3 | **3** |
| HU24 | Editar, buscar y filtrar cuentas de usuario | 5 | 5 | 5 | 5 | **5** |
| HU25 | Consultar y filtrar solicitudes de ajuste de inventario | 3 | 3 | 3 | 3 | **3** |
| HU26 | Crear el primer administrador al desplegar en producción | 3 | 3 | 3 | 3 | **3** |
| HU27 | Arrancar el sistema de forma segura y verificar su estado | 5 | 5 | 5 | 5 | **5** |
| HU28 | Crear una nueva receta (producto) desde la interfaz *(implementada en #99)* | 8 | 8 | 8 | 8 | **8** |
| HU29 | Cambiar mi propia contraseña *(pendiente de construir)* | 3 | 3 | 3 | 3 | **3** |
| HU30 | Publicar el sistema con HTTPS *(pendiente de construir)* | 5 | 5 | 5 | 5 | **5** |

### Razonamiento de la estimación inicial

| HU | Por qué ese valor |
|---|---|
| HU16 — **8** | Una compra tiene varias líneas y todo debe ocurrir en una sola transacción: crear la compra, sumar stock de cada material y escribir el Kardex. Validaciones de proveedor y materiales, código consecutivo, total calculado y un formulario con filas dinámicas. Más complejo que HU03 (5), pero sin el bloqueo pesimista de HU08 (13). |
| HU17 — **3** | Solo lectura: listado paginado con tres filtros y un modal de detalle. Equivalente a HU04 (3). |
| HU18 — **5** | CRUD de un catálogo con validaciones, nombre único (409) y borrado lógico. Comparable a HU03 (5). |
| HU19 — **5** | CRUD con unicidad compuesta (tipo de casetón + material), selector que oculta lo ya usado y una pestaña por tipo. Comparable a HU03 (5). |
| HU20 — **5** | Poco código pero alto riesgo de seguridad: rotación de tokens, cookie `httpOnly`, hash en base de datos y un interceptor que renueva la sesión sin repetir peticiones. La incertidumbre sube el valor. |
| HU21 — **3** | Lógica simple (contador, bloqueo y límite por IP), pero crítica; se probó con casos específicos. |
| HU22 — **3** | Formulario de edición con actualización parcial, validaciones simples y NIT inmutable. Sin transacciones ni reglas complejas. Equivalente a HU04 (3). |
| HU23 — **3** | Solo lectura: tarjetas de resumen, filtro por estado y búsqueda por cliente que se combinan. Equivalente a HU04 (3). |
| HU24 — **5** | Edición con varias reglas (correo único, rol existente, política de contraseña, no auto-desactivarse) más búsqueda y filtro por rol. Comparable a HU03 (5). |
| HU25 — **3** | Solo lectura con tres filtros (estado, tipo, texto) y paginación. Equivalente a HU04 (3). |
| HU26 — **3** | Comando pequeño que reutiliza la validación de contraseña de HU02. Poco código, pero es lo que permite entrar a un sistema recién desplegado. |
| HU27 — **5** | Varias piezas pequeñas pero críticas: validación de configuración con mensajes claros, `/health` que consulta la base de datos, healthchecks de Docker y manejador global de errores. Comparable a HU03 (5). |
| HU28 — **8** | *(Pendiente.)* Endpoint nuevo con transacción en dos tablas (producto y líneas de receta), formulario dinámico con lista de materiales y una decisión de negocio abierta (si el producto aparece en "Nuevo Pedido"). Comparable a HU16 (8). |
| HU29 — **3** | *(Pendiente.)* Un endpoint y un formulario que reutilizan las reglas de HU02; revocar las demás sesiones agrega algo de riesgo. |
| HU30 — **5** | *(Pendiente.)* Poco código, pero depende del dominio y del proveedor del certificado (proxy con TLS, redirección, HSTS, renovación). La incertidumbre sube el valor, como en HU20 (5). |

## 4. Historias HU01 a HU15

Se estimaron en la planificación inicial del proyecto (agosto de 2026) y su puntaje está en [`03-historias-de-usuario.md`](../03-historias-de-usuario.md). **No se conserva el detalle de los votos individuales** de esa planificación. A partir del Sprint 6 el detalle de cada sesión se registra en la sección siguiente.

## 5. Registro de sesiones

Copiar este bloque por cada sesión de planning poker y llenarlo en el momento (no después).

### Sesión 2026-11-30

- **Facilitador:** Javier Sepúlveda
- **Participantes:** Andrés Fernández, Javier Sepúlveda, Oscar Ruiz
- **Historias estimadas:** HU16 a HU30

| HU | Ronda 1 (votos) | Ronda 2 | Ronda 3 | Puntos acordados | Quién votó más alto / más bajo y por qué |
|---|---|---|---|---|---|
| HU16 | 8 / 8 / 8 | — | — | **8** | Consenso en Ronda 1: transacción multi-tabla y formulario dinámico |
| HU17 | 3 / 3 / 3 | — | — | **3** | Consenso en Ronda 1: solo lectura con filtros y modal de detalle |
| HU18 | 5 / 5 / 5 | — | — | **5** | Consenso en Ronda 1: CRUD con validaciones y baja lógica |
| HU19 | 5 / 5 / 5 | — | — | **5** | Consenso en Ronda 1: CRUD con unicidad compuesta y pestañas |
| HU20 | 5 / 5 / 5 | — | — | **5** | Consenso en Ronda 1: rotación de tokens e interceptor HTTP |
| HU21 | 3 / 3 / 3 | — | — | **3** | Consenso en Ronda 1: contador de intentos y bloqueo en BD |
| HU22 | 3 / 3 / 3 | — | — | **3** | Consenso en Ronda 1: edición parcial simple |
| HU23 | 3 / 3 / 3 | — | — | **3** | Consenso en Ronda 1: filtros combinados en pedidos |
| HU24 | 5 / 5 / 5 | — | — | **5** | Consenso en Ronda 1: reglas de negocio sobre cuentas y roles |
| HU25 | 3 / 3 / 3 | — | — | **3** | Consenso en Ronda 1: solo lectura con filtros y paginación |
| HU26 | 3 / 3 / 3 | — | — | **3** | Consenso en Ronda 1: script CLI reutilizando validaciones |
| HU27 | 5 / 5 / 5 | — | — | **5** | Consenso en Ronda 1: arranque seguro, `/health` y manejo de errores |
| HU28 | 8 / 8 / 8 | — | — | **8** | Consenso en Ronda 1: transacción producto + recetas y UI dinámica |
| HU29 | 3 / 3 / 3 | — | — | **3** | Consenso en Ronda 1: reutiliza reglas de contraseña de HU02 |
| HU30 | 5 / 5 / 5 | — | — | **5** | Consenso en Ronda 1: configuración TLS/proxy y renovación |

**Riesgos o dudas que salieron de la discusión:**
- En HU28 se confirmó que el producto nuevo queda disponible en el catálogo general (`tipos_caseton`) para usarlo en **Nuevo Pedido** y en el motor BOM.
- En HU29 conviene invalidar las sesiones previas al cambiar la contraseña.
- En HU30 la complejidad depende del dominio final y del proveedor de certificados TLS.

## 6. Cómo corre la estimación en el repositorio

1. Cada historia nueva se crea como issue (plantilla `feature_request`) con su estimación inicial.
2. En la reunión de planning se vota y se anota el resultado en la sección 5.
3. Los puntos finales se actualizan en [`03-historias-de-usuario.md`](../03-historias-de-usuario.md) y en [`product-backlog.md`](./product-backlog.md).
4. Al cerrar el sprint se compara lo estimado con lo realmente entregado para calibrar el siguiente.
