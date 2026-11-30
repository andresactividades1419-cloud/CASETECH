# Metodología Scrum — Cómo trabajamos en CASETECH ERP

> **Propósito:** documentar cómo el equipo aplica la metodología ágil **Scrum** en el desarrollo de **CASETECH ERP**, integrando roles, artefactos, ceremonias, estimación y flujo de trabajo en GitHub.
> **Documentos relacionados:** [`product-backlog.md`](./product-backlog.md) · [`planning-poker.md`](./planning-poker.md) · [`../03-historias-de-usuario.md`](../03-historias-de-usuario.md) · [`../equipo-y-retrospectiva.md`](../equipo-y-retrospectiva.md) · [`../matriz-rotacion.md`](../matriz-rotacion.md)

---

## 1. Marco de trabajo general

En **CASETECH ERP** trabajamos con **Scrum** adaptado a un equipo de **3 integrantes** y apoyado directamente en **GitHub**:

- Los requisitos del negocio se expresan como **Historias de Usuario (HU)** con criterios de aceptación en formato **Gherkin** (`Dado / Cuando / Entonces`).
- Cada historia y tarea técnica se gestiona como un **Issue** en el repositorio y se visualiza en el tablero **GitHub Projects (`CASETECH`)**.
- El trabajo se organiza en **Sprints** cortos e incrementales que desembocan en la rama de integración `develop` y posteriormente en `main`.

---

## 2. Roles Scrum en el equipo

| Rol | Responsable | Responsabilidades principales |
|---|---|---|
| **Product Owner** | **Andrés Fernández** | Define la visión del producto, prioriza el Product Backlog (MoSCoW), resuelve dudas funcionales (por ejemplo permisos por rol o reglas de negocio) y acepta o rechaza el incremento al cierre del sprint. |
| **Scrum Master** | **Javier Sepúlveda** | Facilita las ceremonias, vela por el cumplimiento de los acuerdos de trabajo (revisión de PRs, CI en verde, tamaño de commits), apoya la resolución de bloqueos y coordina las retrospectivas. |
| **Equipo de Desarrollo** | **Andrés Fernández · Javier Sepúlveda · Oscar Ruiz** | Diseña, implementa (backend, base de datos, frontend), escribe pruebas automatizadas y actualiza la documentación técnica y de usuario. |

---

## 3. Artefactos Scrum

### 3.1 Product Backlog
- Se mantiene en [`03-historias-de-usuario.md`](../03-historias-de-usuario.md) y [`product-backlog.md`](./product-backlog.md).
- Reúne **30 historias de usuario (`HU01` a `HU30`)** por un total de **166 puntos de historia**.
- Se prioriza mediante la matriz **MoSCoW** (*Must Have* para el núcleo operativo del ERP y *Should Have* para mejoras complementarias).

### 3.2 Sprint Backlog y Tablero Kanban (GitHub Projects)
El tablero **CASETECH** refleja el estado real de cada tarea mediante columnas:

| Columna en el tablero | Significado |
|---|---|
| **Hacer** | Trabajo comprometido para el sprint actual, listo para tomarse. |
| **reserva** | Trabajo identificado o deuda técnica priorizada para sprints posteriores. |
| **En curso** | Tareas en desarrollo activo (acuerdo: máximo 2 issues en progreso por persona). |
| **Hecho** | Tareas con código fusionado en `develop`, pruebas pasando y documentación actualizada. |

### 3.3 Incremento del Producto
Cada sprint entrega funcionalidad verificable y desplegable en Docker (`backend` FastAPI + `frontend` React + PostgreSQL), validada por el pipeline de CI (`.github/workflows/tests.yml`).

---

## 4. Ceremonias y Prácticas del Equipo

### 4.1 Planificación y Estimación (Planning Poker)
- Al planificar las historias se utiliza **Planning Poker** ([`planning-poker.md`](./planning-poker.md)) con escala **Fibonacci (`1, 2, 3, 5, 8, 13`)**.
- Se mide **esfuerzo relativo** (incluyendo base de datos, backend, frontend y pruebas), comparando contra historias de referencia conocidas:
  - **HU04 (3 pts):** consulta y filtros de solo lectura.
  - **HU03 (5 pts):** CRUD estándar con validaciones y reglas de unicidad.
  - **HU08 (13 pts):** lógica crítica transaccional con Stored Procedures y bloqueo pesimista.
- Los votos de los 3 integrantes se registran por rondas hasta alcanzar consenso.

### 4.2 Ejecución Diaria y Rotación de Capas
- Para evitar silos de conocimiento, el equipo aplica una **rotación semanal por capas** documentada en [`matriz-rotacion.md`](../matriz-rotacion.md) (frontend, backend, base de datos y pruebas).
- Cada integrante toma sus tareas asignadas en el tablero, mantiene commits pequeños bajo **Conventional Commits** (`feat`, `fix`, `docs`, `style`, `test`, `chore`) y trabaja en una rama dedicada desde `origin/develop`.

### 4.3 Definición de "Terminado" (Definition of Done — DoD)
Una historia o tarea se considera terminada únicamente cuando cumple todos estos puntos:
1. Implementación completa en una rama `tipo/descripcion` creada desde `develop`.
2. Pruebas automatizadas agregadas o actualizadas (Pytest en backend / Vitest en frontend) pasando sin regresiones.
3. Pipeline de CI en verde (`ruff`, `mypy`, `eslint`, `pytest`, `vitest`).
4. Pull Request hacia `develop` vinculado al Issue (`Closes #ID`) y revisado/aprobado por otro integrante del equipo.
5. Documentación afectada actualizada y tarjeta movida a **Hecho**.

### 4.4 Revisión y Retrospectiva
- **Revisión (Sprint Review):** se verifica el funcionamiento real de las historias entregadas en el entorno local/Docker y se actualiza el estado en [`lista-de-chequeo-entrega.md`](../lista-de-chequeo-entrega.md).
- **Retrospectiva (Sprint Retrospective):** se sigue la plantilla de [`equipo-y-retrospectiva.md`](../equipo-y-retrospectiva.md) (*qué salió bien, qué nos frenó, qué aprendimos*, formato *Continuar / Empezar / Parar*, feedback entre pares y acciones concretas con responsable).

---

## 5. Flujo de trabajo técnico (de la tarjeta a producción)

```text
Issue en GitHub (Hacer)
   │
   ▼  (se asigna responsable → pasa a "En curso")
Rama nueva desde origin/develop (ej: feat/..., fix/..., docs/...)
   │
   ▼  (commits pequeños en Conventional Commits + pruebas locales)
Pull Request hacia develop (con "Closes #ID")
   │
   ▼  (CI en verde + revisión de un compañero)
Merge a develop → tarjeta pasa a "Hecho"
   │
   ▼  (cierre de sprint / release)
Pull Request de develop → main + etiqueta de versión
```

---

## 6. Evolución por Sprints

| Sprints | Enfoque principal |
|---|---|
| **Sprints 1 – 4** | Sprints planificados iniciales: autenticación segura, usuarios, proveedores, inventario, compras, pedidos, motor BOM con Stored Procedures, ajustes con doble firma, dashboard y reportes CSV. |
| **Sprint 5** | Consolidación funcional y pruebas automatizadas por capas (unitarias, contratos, dobles, MSW, integración y E2E). |
| **Sprint 6** | Endurecimiento de despliegue, variables de entorno, arranque seguro (`create_admin`), healthchecks y auditoría de calidad. |
| **Sprint 7** | Cierre de funcionalidades pendientes (creación de producto/receta desde UI `#99`, paginación, correcciones de seguridad y documentación Scrum/entrega). |
