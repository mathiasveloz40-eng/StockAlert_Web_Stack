# Criterio 3 · Registro de la primera iteración ADD

## Datos del equipo

- **Proyecto:** StockAlert Web — Sistema de control de stock crítico y alertas de vencimiento para pequeños comercios
- **Integrantes:** Mathias Alejandro Veloz Hanze
- **Repositorio y rama/commit:** `https://github.com/mathiasveloz40-eng/StockAlert_Web_Stack` (rama `main`, commit base de código `145ec3e`)
- **Fecha:** 2026-12-14
- **Iteración:** 1
- **Módulo o elemento seleccionado:** Módulo Núcleo de Despacho FEFO y Control de Stock (`GestionSalidasFEFO`)

## 1. Propósito y alcance de esta iteración

En esta primera iteración se descompone el núcleo operativo de despacho de **StockAlert Web** para garantizar la consistencia estricta del saldo por lote ante ventas concurrentes (`QA-01`), desacoplar las reglas puras de negocio (`CU-02`, `R-01`, `R-02`) de Express y PostgreSQL mediante Arquitectura Hexagonal (`QA-05`), y estandarizar el manejo de errores HTTP (`QA-06`). Queda **dentro** de esta iteración el diseño completo de dominio, puertos de entrada/salida, casos de uso, adaptadores HTTP/persistencia (`PostgreSQL` e `InMemory`) y composición en `bootstrap`. Quedan **fuera** la interfaz gráfica web (`QA-04`) y los pedidos automáticos a proveedores (`R-03`).

## 2. Driver arquitectónico que guiará la iteración

- **ID y nombre del driver:** `QA-01` — Integridad y Confiabilidad (Consistencia transaccional de stock), asociado al caso de uso primario `CU-02` (Registrar salida de lote con criterio FEFO) y la regla obligatoria `R-01` (Prohibido stock negativo).
- **Tipo:** Atributo de calidad (Confiabilidad e Integridad de datos) vinculado a requerimiento funcional primario y regla de negocio.
- **Fuente:** Observación directa del cuaderno manual del comercio (`F-03`), entrevista con el encargado de atención (`F-02`) y validación del propietario (`F-01`).
- **Prioridad e importancia:** **Prioridad #1** en el Árbol de Utilidad con clasificación **(Alta importancia de negocio, Alto riesgo técnico)**. Prevalece sobre `QA-02` (Desempeño) porque un saldo corrupto o negativo invalida cualquier alerta posterior y hace que el comercio pierda confianza frente al cuaderno físico.
- **Riesgo o incertidumbre:** Condiciones de carrera (*race conditions*) cuando dos sesiones en caja o bodega descuentan simultáneamente unidades de un mismo lote vigente, además del riesgo de acoplar la lógica FEFO o el manejo de errores HTTP dentro del dominio o de consultas SQL.

### 2.1 Si eligieron un atributo de calidad

| Parte | Descripción del equipo |
|---|---|
| Fuente del estímulo | Encargado de atención (dos sesiones simultáneas en caja/bodega). |
| Estímulo | Envían al mismo tiempo una solicitud de salida de 5 unidades sobre un lote cuyo saldo disponible es de solo 6 unidades. |
| Artefacto | Endpoint `POST /api/salidas`, caso de uso `RegistrarSalidaService`, regla pura `seleccionarLoteFEFO` y transacción atómica en `PostgresStockRepository`. |
| Entorno | Operación normal en horas pico con concurrencia de peticiones simultáneas sobre el mismo lote. |
| Respuesta | El sistema selecciona el lote vigente más próximo a vencer (FEFO), procesa la primera transacción descontando el saldo a 1 unidad y rechaza la segunda con código HTTP `409 Conflict`, preservando el saldo sin valores negativos. |
| Medida de respuesta | `0` lotes con `saldo < 0` (100 % de rechazos ante stock insuficiente) y tiempo de bloqueo transaccional `<= 150 ms`. |

### 2.2 Si eligieron un requerimiento funcional o una restricción

- **Caso de uso / regla / restricción:** `CU-02` (Registrar salida descontando automáticamente del lote vigente con fecha de caducidad más cercana bajo criterio FEFO, dejando los lotes sin fecha al final) y `R-01` (ninguna operación puede dejar `saldo < 0`).
- **Condiciones de aceptación o cumplimiento:** Toda salida válida descuenta exclusivamente el lote vigente de vencimiento más próximo y registra un movimiento `VENTA`; toda salida que supere el saldo disponible es rechazada con `HTTP 409` sin alterar la base de datos.
- **Impacto arquitectónico:** Obliga a aislar las reglas puras en `src/domain/models.ts`, invertir dependencias mediante puertos en `src/application/ports/` y delegar la persistencia atómica en `src/adapters/out/persistence/`.

### 2.3 ¿Por qué se toma este driver ahora?

`QA-01` ocupa el primer lugar del Árbol de Utilidad `(A, A)` y sostiene la validez de todo el inventario: si se permiten saldos negativos o se descuenta el lote equivocado en horas pico (`F-02`, `F-03`), las alertas (`CU-01`) y el historial (`CU-04`) carecen de confiabilidad. Atender este driver en la Iteración 1 define los límites estructurales del hexágono y resuelve las tensiones `T-01` (Consistencia vs. Latencia) y `T-03` (Desempeño vs. Modificabilidad).

## 3. Elemento que se va a descomponer

- **Elemento elegido:** Sistema **StockAlert Web** (descomposición hacia una arquitectura hexagonal modular centrada en el módulo de despacho `GestionSalidasFEFO`).
- **Responsabilidad actual / situación inicial:** En la versión inicial en capas, los servicios de aplicación dependían directamente de `PostgresStockRepository`, lo que impedía ejecutar pruebas unitarias aisladas sin levantar Docker/PostgreSQL y mantenía acoplada la persistencia al núcleo de negocio.
- **Motivo para seleccionarlo en esta iteración:** Concentra el mayor riesgo técnico (concurrencia sobre el saldo de lotes) y la necesidad de aislar reglas de negocio frente a cambios de infraestructura (`QA-05`).
- **Drivers asociados a este elemento:** `QA-01` (Integridad transaccional), `QA-02` (Latencia `<= 400 ms`), `QA-03` (Autorización RBAC), `QA-05` (Modificabilidad), `QA-06` (Tolerancia a fallos de datos), `CU-02`, `R-01`, `R-02`, `R-04` y tensiones `T-01`, `T-02` y `T-03`.

## 4. Concepto de diseño seleccionado

- **Patrón, táctica o principio que proponen:** **Arquitectura Hexagonal (Puertos y Adaptadores)** con dominio puro en TypeScript, combinada con **Actualización Atómica Condicional** (`UPDATE ... WHERE saldo >= $1`) y **Catálogo Centralizado de Errores**.
- **Cómo responde al driver:**
  1. **Inversión de dependencias (`QA-05`, `T-03`):** `src/domain/models.ts` contiene únicamente tipos y funciones puras (`seleccionarLoteFEFO`, `evaluarEstadoLote`, `esFechaVencida`) sin excepciones ni librerías externas. `src/application/` define puertos primarios (`StockAlertUseCases.ts`), puertos secundarios (`StockRepository.ts`) y excepciones de negocio (`errors.ts`).
  2. **Adaptadores intercambiables (`QA-05`):** `PostgresStockRepository` implementa persistencia real con actualización atómica condicional (`QA-01`, `T-01`), mientras `InMemoryStockRepository` permite probar los casos de uso en memoria sin base de datos.
  3. **Middleware global HTTP (`QA-06`):** `errorHandler.ts` traduce excepciones de aplicación y errores nativos de PostgreSQL (`23503`, `23505`, `23514`, `22P02`) a respuestas JSON uniformes (`400`, `403`, `404`, `409`, `422`, `503`).
- **Alternativa de diseño considerada:** Mantener la arquitectura monolítica en capas tradicionales acoplada directamente a `PostgresStockRepository`.
- **Compromiso o costo aceptado:** Mayor número de carpetas e interfaces de contrato (`ports/in` y `ports/out`) a cambio de aislamiento verificable con `dependency-cruiser` y testabilidad unitaria instantánea.

## 5. Diseño propuesto del módulo

- **Nombre del módulo:** `GestionSalidasFEFO` (articulado dentro de la estructura hexagonal `domain` / `application` / `adapters` / `bootstrap` de StockAlert Web).
- **Responsabilidad principal (una frase):** Seleccionar automáticamente el lote vigente con fecha de caducidad más próxima (criterio FEFO) y descontar atómicamente las unidades vendidas o dadas de baja garantizando la integridad del saldo.
- **Qué no es responsabilidad del módulo:**
  - Renderizar vistas HTML/CSS del lado del servidor (la API expone contratos JSON documentados en `docs/openapi.yaml`).
  - Generar facturación electrónica SRI ni pedidos automáticos por WhatsApp (`R-03`).
  - Importar frameworks HTTP (`express`) o drivers SQL (`pg`) dentro de `domain` o `application`.
- **Información o decisiones internas que oculta:**
  - El algoritmo de ordenamiento FEFO y manejo de lotes sin fecha (`NULLS LAST`) encapsulado en `seleccionarLoteFEFO`.
  - Las sentencias SQL parametrizadas, el manejo del pool `pg` y las transacciones `BEGIN`/`COMMIT`/`ROLLBACK` en `PostgresStockRepository`.
  - La traducción de excepciones de dominio/aplicación y códigos SQLSTATE a estados HTTP en `errorHandler.ts`.
- **Elementos internos que propone:**

| Elemento interno | Responsabilidad | Colabora con / depende de |
|---|---|---|
| `src/domain/models.ts` | Define entidades/interfaces (`LoteConProducto`, `LoteActualizado`, `AlertaEvaluada`, `MovimientoRecord`) y reglas puras (`seleccionarLoteFEFO`, `evaluarEstadoLote`, `esFechaVencida`). | Ningún módulo externo (núcleo 100 % puro). |
| `src/application/ports/in/StockAlertUseCases.ts` | Define los contratos primarios (`RegistrarSalidaUseCase`, `EvaluarAlertasUseCase`, `RegistrarLoteUseCase`, `ConsultarHistorialUseCase`). | `src/domain/models.ts`. |
| `src/application/ports/out/StockRepository.ts` | Define los puertos secundarios `StockRepository` y `AuditoriaRepository`. | `src/domain/models.ts`. |
| `src/application/use-cases/RegistrarSalidaService.ts` y `errors.ts` | Implementa `RegistrarSalidaUseCase` aplicando FEFO y lanzando excepciones tipadas (`ValidacionError`, `StockInsuficienteError`, `RecursoNoEncontradoError`). | `domain/models.ts`, `ports/in`, `ports/out`, `application/errors.ts`. |
| `src/adapters/in/http/*` | `StockAlertController`, `rbacMiddleware`, `stockAlertRoutes` y `errorHandler` traducen peticiones HTTP hacia los puertos primarios y mapean errores a JSON. | `ports/in/StockAlertUseCases.ts`, `ports/out/StockRepository.ts` (`AuditoriaRepository`), `application/errors.ts`. |
| `src/adapters/out/persistence/*` | `PostgresStockRepository` e `InMemoryStockRepository` implementan los puertos secundarios de almacenamiento y auditoría. | `ports/out/StockRepository.ts`, `domain/models.ts`, `db.ts` (`pg`). |
| `src/bootstrap/app.ts` y `server.ts` | *Composition Root* que instancia el adaptador de persistencia y lo inyecta en los casos de uso y controladores. | Todos los módulos para ensamblaje e inyección. |

### 5.1 Interfaz y colaboración

- **Operaciones o eventos que expone:**
  - `POST /api/salidas` (`StockAlertController.registrarSalida` → `RegistrarSalidaUseCase.registrarVentaFEFO`) — Descuenta stock por venta aplicando FEFO automático.
  - `POST /api/mermas` (`StockAlertController.registrarMerma` → `RegistrarSalidaUseCase.registrarMerma`, protegido por `exigirRolAdmin`) — Registra baja por merma sobre un lote específico.
- **Datos de entrada y salida:**
  - **Entrada `POST /api/salidas`:** Body `{ productoId: number, cantidad: number }` + cabecera opcional `x-user-role`.
  - **Salida exitosa (`201 Created`):** `{ mensaje: string, lote: LoteActualizado }`.
  - **Salidas de error estructuradas:** `{ error: string, code: string }` con estados `400` (`VALIDATION_ERROR`), `403` (`FORBIDDEN_ROLE`), `404` (`RESOURCE_NOT_FOUND`), `409` (`INSUFFICIENT_STOCK`) y `422` (`EXPIRED_OR_INVALID_LOT`).
- **Dependencias permitidas:**
  - `adapters/in/http` → `application/ports/*`, `application/errors.ts` y `domain/models.ts`.
  - `adapters/out/persistence` → `application/ports/out` y `domain/models.ts`.
  - `application/use-cases` → `application/ports/*`, `application/errors.ts` y `domain/models.ts`.
  - `bootstrap` → `adapters/*` y `application/use-cases/*`.
- **Dependencias que deben evitarse (validadas por `.dependency-cruiser.cjs`):**
  - `src/domain` **nunca** debe importar archivos fuera de `src/domain`.
  - `src/application` **nunca** debe importar `src/adapters` ni `src/bootstrap`.
  - `src/adapters/in` **nunca** debe importar `src/adapters/out` ni `src/application/use-cases`.
- **Flujo principal de colaboración (`POST /api/salidas`):**
  1. El cliente envía `POST /api/salidas` con `{ productoId, cantidad }` y cabecera `x-user-role`.
  2. `StockAlertController.registrarSalida` valida los números e invoca el puerto primario `salidaUseCase.registrarVentaFEFO(productoId, cantidad, rol)`.
  3. `RegistrarSalidaService` consulta `repository.obtenerLotesPorProducto(productoId)` a través del puerto secundario `StockRepository`.
  4. `RegistrarSalidaService` invoca la función pura `seleccionarLoteFEFO(lotes, cantidad)` en `domain/models.ts`; si retorna `null`, lanza `StockInsuficienteError` (`409`).
  5. `RegistrarSalidaService` ejecuta `repository.descontarLoteAtomico(loteElegido.id, cantidad, 'VENTA', ..., rol)`.
  6. `PostgresStockRepository` ejecuta dentro de `BEGIN`/`COMMIT` la actualización condicional `UPDATE lotes SET saldo = saldo - $1 WHERE id = $2 AND saldo >= $1` e inserta el movimiento.
  7. Si `rowCount === 0`, lanza `StockInsuficienteError`; `globalErrorHandler` transforma cualquier excepción en respuesta JSON estándar (`201` o `409`).

### 5.2 Representación opcional

```text
[Cliente HTTP / Postman / Supertest]
                 │  POST /api/salidas
                 ▼
┌─────────────────────────────────────────────────────────────────┐
│ Adaptador Entrada: adapters/in/http/StockAlertController.ts     │
│                    + rbacMiddleware.ts + errorHandler.ts        │
└────────────────────────────────┬────────────────────────────────┘
                                 │ invoca Puerto In
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│ Puerto In: application/ports/in/StockAlertUseCases.ts           │
└────────────────────────────────┬────────────────────────────────┘
                                 │ implementa
                                 ▼
┌─────────────────────────────────────────────────────────────────┐
│ Caso de Uso: application/use-cases/RegistrarSalidaService.ts    │
│      │                                                   │      │
│      │ reglas puras                                      │ usa  │
│      ▼                                                   ▼      │
│ [Dominio: domain/models.ts]        [Puerto Out: StockRepository]│
└──────────────────────────────────────────────────────────┬──────┘
                                                           ▲
                                    ┌──────────────────────┴──────┐
                                    │ implementa (Adaptadores Out)│
                       ┌────────────┴────────────┐   ┌────────────┴────────────┐
                       │ PostgresStockRepository │   │ InMemoryStockRepository │
                       │    (db.ts -> pg)        │   │   (Pruebas unitarias)   │
                       └─────────────────────────┘   └─────────────────────────┘

Leyenda: A ──► B = A depende de / invoca a B (todas las dependencias apuntan hacia el núcleo).