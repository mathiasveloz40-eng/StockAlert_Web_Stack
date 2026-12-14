# ADR-003: Implementación de `InMemoryStockRepository` como adaptador secundario para pruebas unitarias aisladas

- **Estado:** Aceptada
- **Fecha:** 2026-12-14
- **Responsables:** Mathias Alejandro Veloz Hanze
- **Iteración ADD relacionada:** `docs/add/iteracion-1.md` (Secciones 4, 5 y 6)
- **Módulo(s) relacionado(s):** `GestionSalidasFEFO` (`src/adapters/out/persistence/InMemoryStockRepository.ts`)
- **Drivers relacionados:** `QA-05` (Modificabilidad), `QA-06` (Tolerancia a datos incompletos), `CU-01` (Evaluar alertas), `CU-02` (Registrar salida FEFO), `R-05` (Datos simulados)

## 1. Contexto

### Problema que requiere una decisión

Al adoptar Arquitectura Hexagonal (`ADR-001`) y definir los puertos secundarios `StockRepository` y `AuditoriaRepository` (`ADR-002`), el equipo necesita validar la lógica de los casos de uso (`RegistrarSalidaService`, `EvaluarAlertasService`) de forma rápida y determinista sin depender de que el contenedor Docker de PostgreSQL esté encendido ni de limpiar tablas entre cada caso borde.

### Drivers y restricciones

- **`QA-05` (Modificabilidad — Prioridad #5):** Validar cambios en reglas de negocio con `0` regresiones y ciclos cortos de retroalimentación (`<= 4 horas-persona`).
- **`QA-06` (Tolerancia a datos incompletos — Prioridad #6):** Probar múltiples combinaciones de lotes sin fecha o con umbrales nulos (`INDETERMINADO`) sin saturar la base de datos de integración.
- **`R-05` (Supuesto operativo):** El prototipo emplea datos simulados para verificar escenarios de caducidad y rotación.

### Consecuencia de no decidir

Todas las pruebas de casos de uso dependerían de PostgreSQL en Docker, ralentizando la ejecución de `Vitest`, acoplando los tests unitarios a datos semilla SQL y dejando sin demostrar el intercambio real de adaptadores secundarios del hexágono.

## 2. Alternativas consideradas

| Alternativa | Cómo funcionaría | Ventajas respecto a los drivers | Costos, riesgos o límites |
|---|---|---|---|
| A. Probar únicamente contra PostgreSQL en Docker | Todas las pruebas unitarias y de integración ejecutan consultas SQL contra el contenedor `stockalert_db`. | Prueba el SQL real en todos los escenarios. | Ejecución más lenta, requiere infraestructura activa y no demuestra sustitución de adaptadores en el hexágono. |
| B. Adaptador secundario `InMemoryStockRepository` implementando `StockRepository` y `AuditoriaRepository` | Clase en `src/adapters/out/persistence/InMemoryStockRepository.ts` que almacena productos, lotes, movimientos y auditoría en arreglos en memoria respetando exactamente el contrato de los puertos. | Ejecuta pruebas unitarias de `RegistrarSalidaService` y `EvaluarAlertasService` en milisegundos sin Docker (`QA-05`, `QA-06`) y demuestra polimorfismo hexagonal. | Debe mantenerse sincronizado con la firma de `StockRepository` y replicar la lógica de filtrado básico (`saldo > 0`). |
| C. *Mocks* ad-hoc (`vi.fn()`) dispersos en cada archivo de test | Crear objetos simulados parciales en cada prueba con `vi.fn()`. | Evita mantener una clase adicional. | Duplica configuración en cada test y no verifica el cumplimiento completo de las interfaces `StockRepository` y `AuditoriaRepository`. |

## 3. Decisión

**Se decide:** Implementar **`InMemoryStockRepository`** en `src/adapters/out/persistence/InMemoryStockRepository.ts` cumpliendo íntegramente los contratos `StockRepository` y `AuditoriaRepository`, utilizándolo en las pruebas unitarias de casos de uso (`RegistrarSalidaService.test.ts` y `EvaluarAlertasService.test.ts`), mientras `PostgresStockRepository` se reserva para ejecución en `bootstrap/app.ts` y pruebas de concurrencia/API.

**Justificación:** Esta decisión materializa el beneficio principal de la Arquitectura Hexagonal (`QA-05`): permite intercambiar el adaptador de persistencia sin modificar una sola línea de `domain` ni `application`, acelerando la validación de reglas FEFO y casos borde de `QA-06`.

## 4. Consecuencias

### Positivas

- Ejecución ultrarrápida y determinista de pruebas unitarias de casos de uso sin requerir base de datos activa (`QA-05`).
- Facilita probar escenarios borde de fechas caducadas y datos nulos (`QA-06`, `R-02`).
- Valida en tiempo de compilación (`tsc`) que el adaptador cumple exactamente los contratos definidos en `ports/out`.

### Costos o consecuencias negativas

- Requiere actualizar `InMemoryStockRepository.ts` cada vez que se agregue un nuevo método a los puertos secundarios `StockRepository` o `AuditoriaRepository`.

### Riesgos y mitigaciones

| Riesgo | Mitigación / responsable |
|---|---|
| Divergencia de comportamiento entre `InMemoryStockRepository` y `PostgresStockRepository` (por ejemplo, ordenamiento o control de saldo). | Mantener `tests/PostgresStockRepository.test.ts` y `tests/StockAlertApi.test.ts` ejecutándose contra PostgreSQL real para validar concurrencia y SQL (Responsable: Mathias Veloz). |

## 5. Verificación y condiciones para revisar la decisión

- **Evidencia para comprobarla:** Ejecución de `npm test` verificando que `tests/RegistrarSalidaService.test.ts` y `tests/EvaluarAlertasService.test.ts` pasan usando exclusivamente `InMemoryStockRepository`.
- **Resultado esperado:** Pruebas unitarias en verde en menos de `50 ms` y cumplimiento estricto de los contratos de `ports/out`.
- **Se revisará esta ADR si:** Se incorporan consultas analíticas complejas en `ConsultarHistorialService` cuya simulación en memoria deje de aportar valor frente a pruebas de integración SQL.

## 6. Trazabilidad y referencias

- **Driver(s):** `QA-05`, `QA-06`, `CU-01`, `CU-02`, `R-02`, `R-05`.
- **Sección de la iteración ADD:** `docs/add/iteracion-1.md` (Secciones 4, 5, 6 y 8).
- **Archivos/código afectados o previstos:** `src/adapters/out/persistence/InMemoryStockRepository.ts`, `src/application/ports/out/StockRepository.ts`, `tests/RegistrarSalidaService.test.ts`, `tests/EvaluarAlertasService.test.ts`.
- **Fuentes consultadas:** Criterio 1 Parte 2 (`QA-05`, `QA-06`), plantilla de Arquitectura Hexagonal y `docs/bitacora.md`.