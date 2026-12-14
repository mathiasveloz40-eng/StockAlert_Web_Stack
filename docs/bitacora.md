# Bitácora de Incrementos y Trazabilidad Arquitectónica — StockAlert Web

| Fecha | Incremento | Drivers / Escenarios atendidos | Componentes / Archivos modificados | Pruebas ejecutadas y resultado | Pendientes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-11-18 | **INC-01:** Esquema relacional PostgreSQL en Docker y datos semilla simulados. | `R-01` (saldo >= 0), `R-04` (PostgreSQL), `R-05` (datos simulados), `QA-06` (lote sin fecha). | `compose.yaml`, `db/init/001_create_stockalert.sql`, `.env.example` | Verificación con `psql \dt` en contenedor `stockalert_db` (puerto `5433`): 4 tablas creadas e inicializadas. | Conectar capa de persistencia en Node.js. |
| 2026-11-20 | **INC-02:** Implementación de capas `domain` y `persistence` con descuento atómico condicional. | `CU-02` (FEFO), `QA-01` (concurrencia), `T-01` (integridad vs. latencia sin bloqueos largos). | `src/domain/models.js`, `src/domain/errors.js`, `src/persistence/db.js`, `src/persistence/PostgresStockRepository.js` | `tests/PostgresStockRepository.test.js` (Vitest): 2 pruebas aprobadas (consulta semilla y 2 descuentos simultáneos sobre saldo 6 -> 1 éxito y 0 negativos). | Implementar servicios de casos de uso y capa HTTP. |
| 2026-11-21 | **INC-03:** Lógica pura de clasificación de alertas y casos de uso `CU-01` a `CU-04`. | `CU-01..04`, `R-02` (`INDETERMINADO`), `QA-05` y `T-03` (reglas desacopladas del SQL). | `src/application/EvaluarAlertasService.js`, `RegistrarSalidaService.js`, `RegistrarLoteService.js`, `ConsultarHistorialService.js` | `tests/EvaluarAlertasService.test.js` (Vitest): 2 pruebas aprobadas (`INDETERMINADO` y `POR_VENCER`). | Exponer endpoints REST y control de roles RBAC. |
| 2026-11-23 | **INC-04:** Capa de presentación Express, control RBAC con auditoría, estandarización a JavaScript puro (`R-04`) y contrato OpenAPI. | `QA-03` (HTTP 403 + auditoría), `T-02` (agilidad en venta vs. control en mermas/umbrales), `QA-06` (HTTP 422). | `src/presentation/rbacMiddleware.js`, `StockAlertController.js`, `stockAlertRoutes.js`, `src/app.js`, `src/server.js`, `docs/openapi.yaml`, `README.md` | `tests/StockAlertApi.test.js` (Supertest + Vitest): 3 pruebas aprobadas (`200`, `403`, `422`). Suite total: 7/7 pruebas en verde. | Evaluar interfaz web ligera opcional para demostración visual. |


## Migración a TypeScript, purificación de dominio y catálogo de errores (2026-12-14)

- **Contexto:** Tras la retroalimentación recibida sobre la entrega en JavaScript, se solicitó retirar `errors.js` de `src/domain/` para mantener el dominio enfocado exclusivamente en reglas de negocio y ampliar el catálogo de errores para evitar respuestas `500 Internal Server Error` ante fallos controlables.
- **Decisión técnica:**
  1. Se migró todo el proyecto (`src/` y `tests/`) a **TypeScript** con compilación estricta (`tsconfig.json`) y ejecución con `tsx` y `Vitest`.
  2. Se consolidó `src/domain/models.ts` como capa pura (tipos, constantes y funciones puras `evaluarEstadoLote`, `seleccionarLoteFEFO` y `esFechaVencida`) sin clases de excepción.
  3. Se creó `src/application/errors.ts` con la jerarquía `AppError` (`ValidacionError` 400, `NoAutorizadoError` 403, `RecursoNoEncontradoError` 404, `StockInsuficienteError` 409, `ConflictoDuplicadoError` 409 y `LoteVencidoError` 422).
  4. Se implementó `src/presentation/errorHandler.ts` (`notFoundHandler` y `globalErrorHandler`) para interceptar rutas inexistentes, JSON sintácticamente inválido y errores nativos de PostgreSQL (`23503`, `23505`, `23514`, `22P02`, `22001`, `503`).
- **Verificación:** Compilación limpia (`npm run build`) y 3 suites de prueba en verde (`8/8` tests en `Vitest`) contra PostgreSQL en Docker.

## Migración a Arquitectura Hexagonal (2026-12-14)

- **Contexto:** Se requería aislar el dominio y los casos de uso de Express y PostgreSQL, además de demostrar el intercambio de adaptadores.
- **Decisión técnica:**
  1. Se reorganizó el código bajo `domain`, `application`, `adapters/in/http`, `adapters/out/persistence` y `bootstrap`.
  2. Se añadieron puertos primarios en `application/ports/in` y puertos secundarios en `application/ports/out`.
  3. `PostgresStockRepository` implementa el puerto de persistencia y `InMemoryStockRepository` permite pruebas sin infraestructura.
  4. Se añadió `dependency-cruiser` para validar automáticamente las dependencias hexagonales.
- **Verificación:** `npm run build` pasó, `npm run architecture:check` encontró 0 violaciones y `npm test` pasó con 4 archivos y 9 pruebas.


