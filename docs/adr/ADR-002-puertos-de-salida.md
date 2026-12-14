# ADR-002: Diseño de puertos secundarios 
- **Estado:** Aceptada
- **Fecha:** 2026-12-14
- **Responsables:** Mathias Alejandro Veloz Hanze
- **Iteración ADD relacionada:** `docs/add/iteracion-1.md` (Secciones 2.1, 4 y 5.1)
- **Módulo(s) relacionado(s):** `GestionSalidasFEFO` (`src/application/ports/out/StockRepository.ts` y `src/adapters/out/persistence/PostgresStockRepository.ts`)
- **Drivers relacionados:** `QA-01` (Integridad y Confiabilidad), `QA-02` (Desempeño / Latencia), `QA-03` (Seguridad / Auditoría), `R-01` (Prohibido stock negativo), `T-01` (Consistencia transaccional vs. Latencia)

## 1. Contexto

### Problema que requiere una decisión

En horas pico de atención (`F-02`), dos peticiones concurrentes (`POST /api/salidas`) pueden intentar descontar unidades del mismo lote vigente simultáneamente. Además, el middleware RBAC (`QA-03`) necesita registrar intentos no autorizados sin acoplarse a PostgreSQL. Se requiere definir contratos de salida (`ports/out`) que abstraigan la persistencia y garanticen atomicidad transaccional sin degradar la latencia de lectura del tablero (`QA-02`).

### Drivers y restricciones

- **`QA-01` (Integridad y Confiabilidad — Prioridad #1):** Exige `0` lotes con `saldo < 0` ante concurrencia, rechazando excedentes con HTTP `409 Conflict` y tiempo de bloqueo `<= 150 ms`.
- **`QA-02` (Desempeño — Prioridad #2):** Consultas de alertas en `p95 <= 400 ms` sin bloqueos largos de tabla.
- **`T-01` (Trade-off Consistencia vs. Latencia):** Evitar condiciones de carrera en escritura sin encadenar bloqueos pesimistas que frenen lecturas concurrentes.

### Consecuencia de no decidir

Si los puertos secundarios expusieran operaciones separadas de lectura y escritura (`leerSaldo` + `escribirSaldo`), cualquier adaptador sería vulnerable a condiciones de carrera y saldos negativos (`R-01`).

## 2. Alternativas consideradas

| Alternativa | Cómo funcionaría | Ventajas respecto a los drivers | Costos, riesgos o límites |
|---|---|---|---|
| A. Métodos CRUD granulares (`obtenerLote` + `actualizarSaldo`) | El caso de uso lee el saldo, resta en memoria y llama a `actualizarSaldo(id, nuevoSaldo)`. | Interfaz de repositorio genérica. | Vulnerable a condiciones de carrera entre lectura y escritura; viola `QA-01` y `R-01`. |
| B. Puertos orientados a intención (`StockRepository` con `descontarLoteAtomico` + `AuditoriaRepository`) | El puerto secundario exige una operación atómica `descontarLoteAtomico(...)` que en `PostgresStockRepository` ejecuta `UPDATE lotes SET saldo = saldo - $1 WHERE id = $2 AND saldo >= $1` dentro de `BEGIN`/`COMMIT`. | Garantiza atomicidad a nivel de fila en PostgreSQL (`0` saldos negativos, `QA-01`), bloqueos mínimos (`<= 150 ms`, `T-01`) y segrega auditoría (`AuditoriaRepository`). | El contrato del puerto es específico del dominio de inventario y retorna `null` cuando hay colisión de saldo. |
| C. Bloqueo pesimista (`SELECT ... FOR UPDATE`) con aislamiento `SERIALIZABLE` | Bloquea filas desde la consulta inicial hasta finalizar toda la petición. | Máximo aislamiento teórico. | Mayor contención de locks y riesgo de *deadlocks* bajo concurrencia, penalizando `QA-02` (`T-01`). |

## 3. Decisión

**Se decide:** Definir los puertos secundarios segregados **`StockRepository`** (con la operación atómica `descontarLoteAtomico`) y **`AuditoriaRepository`** en `src/application/ports/out/StockRepository.ts`, implementados en `PostgresStockRepository.ts` mediante **actualización atómica condicional (`UPDATE ... WHERE saldo >= $1`) en transacción corta** y restricción `CHECK (saldo >= 0)` en PostgreSQL.

**Justificación:** Esta decisión resuelve directamente `T-01` y `QA-01`: PostgreSQL serializa atómicamente el descuento sobre la fila afectada solo durante el `UPDATE`, devolviendo `rowCount = 0` (`null`) a la petición perdedora para que `RegistrarSalidaService` lance `StockInsuficienteError` (`HTTP 409`), sin bloquear lecturas concurrentes (`QA-02`).

## 4. Consecuencias

### Positivas

- Elimina por completo la posibilidad de saldos negativos bajo peticiones paralelas (`QA-01`, `R-01`).
- Garantiza consistencia atómica entre la actualización de `lotes.saldo` y la inserción histórica en `movimientos`.
- Permite que `rbacMiddleware.ts` dependa únicamente de `AuditoriaRepository` sin conocer detalles de SQL (`QA-03`).

### Costos o consecuencias negativas

- Ante una colisión concurrente sobre el último lote, la segunda solicitud recibe `409 Conflict` para reintentar con el siguiente lote vigente en lugar de reasignarse automáticamente dentro de la misma transacción.

### Riesgos y mitigaciones

| Riesgo | Mitigación / responsable |
|---|---|
| Fuga de conexiones del pool `pg` ante un fallo intermedio en la transacción. | Uso estricto de `try / catch / finally` con `ROLLBACK` y `client.release()` en `PostgresStockRepository.ts` (Responsable: Mathias Veloz). |

## 5. Verificación y condiciones para revisar la decisión

- **Evidencia para comprobarla:** Prueba de integración y concurrencia `tests/PostgresStockRepository.test.ts` disparando descuentos paralelos (`Promise.all`) sobre un lote con saldo limitado.
- **Resultado esperado:** Solo una transacción descuenta el saldo (`saldo = 1`), la concurrente retorna `null` (`HTTP 409`) y `0` registros quedan con `saldo < 0`.
- **Se revisará esta ADR si:** El negocio requiere dividir automáticamente una misma venta entre múltiples lotes cuando el primer lote FEFO no cubre toda la cantidad solicitada.

## 6. Trazabilidad y referencias

- **Driver(s):** `QA-01`, `QA-02`, `QA-03`, `R-01`, `T-01`.
- **Sección de la iteración ADD:** `docs/add/iteracion-1.md` (Secciones 2.1, 4, 5 y 8).
- **Archivos/código afectados o previstos:** `src/application/ports/out/StockRepository.ts`, `src/adapters/out/persistence/PostgresStockRepository.ts`, `src/adapters/in/http/rbacMiddleware.ts`, `db/init/001_create_stockalert.sql`.
- **Fuentes consultadas:** Criterio 1 Parte 2 (`T-01`), documentación oficial de PostgreSQL (Row-Level Locks) y `docs/bitacora.md`.