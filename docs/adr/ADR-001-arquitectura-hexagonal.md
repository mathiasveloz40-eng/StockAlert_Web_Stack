
# ADR-001: Adopción de Arquitectura Hexagonal (Puertos y Adaptadores) con dominio puro en TypeScript

- **Estado:** Aceptada
- **Fecha:** 2026-12-14
- **Responsables:** Mathias Alejandro Veloz Hanze
- **Iteración ADD relacionada:** `docs/add/iteracion-1.md` (Secciones 4 y 5)
- **Módulo(s) relacionado(s):** `GestionSalidasFEFO` (`domain`, `application`, `adapters`, `bootstrap`)
- **Drivers relacionados:** `QA-05` (Modificabilidad), `QA-06` (Tolerancia a datos incompletos), `CU-02` (Registrar salida FEFO), `T-03` (Cálculo en tiempo real vs. Modificabilidad de reglas)

## 1. Contexto

### Problema que requiere una decisión

**StockAlert Web** debe aplicar reglas críticas de negocio (criterio FEFO, validación de fechas vencidas, evaluación de estados `INDETERMINADO` y prohibición de stock negativo `R-01`) mientras expone una API REST en Express sobre PostgreSQL. En una arquitectura en capas tradicional, los servicios de aplicación dependen directamente de la clase concreta de persistencia y los errores pueden mezclarse con el dominio o filtrarse como `500 Internal Server Error`.

### Drivers y restricciones

- **`QA-05` (Modificabilidad — Prioridad #5):** Incorporar o ajustar una regla de negocio debe tomar `<= 4 horas-persona`, afectar `<= 3` archivos y producir `0` regresiones.
- **`QA-06` (Tolerancia a fallos de datos — Prioridad #6):** `0` caídas del servidor (`HTTP 500 = 0 %`) ante datos incompletos o entradas inválidas.
- **`T-03` (Trade-off Desempeño vs. Modificabilidad):** Evaluar reglas de negocio en funciones puras de TypeScript sin acoplarlas a consultas SQL nativas ni a controladores web.

### Consecuencia de no decidir

El núcleo de negocio quedaría acoplado a Express y PostgreSQL, impidiendo validar automáticamente las fronteras arquitectónicas y dificultando la evolución del sistema sin regresiones.

## 2. Alternativas consideradas

| Alternativa | Cómo funcionaría | Ventajas respecto a los drivers | Costos, riesgos o límites |
|---|---|---|---|
| A. Monolito en 4 capas cerradas sin inversión de dependencias | `application` importa directamente `PostgresStockRepository` y `presentation` importa los servicios concretos. | Menor cantidad inicial de interfaces. | Acopla los casos de uso a PostgreSQL; dificulta intercambiar almacenamiento en pruebas (`QA-05`). |
| B. Arquitectura Hexagonal (Puertos y Adaptadores) con dominio puro y catálogo de errores | `domain/models.ts` contiene solo tipos y funciones puras (sin excepciones); `application/ports` define contratos `in` y `out`; `adapters/` implementa HTTP y persistencia; `bootstrap/` inyecta dependencias. | Aísla al 100 % el núcleo (`QA-05`, `T-03`), permite verificación automática con `dependency-cruiser` y estandariza errores HTTP en `errorHandler.ts` (`QA-06`). | Requiere definir interfaces de puertos y mantener disciplina estricta en la dirección de imports. |
| C. Microservicios separados por caso de uso | Desplegar servicios independientes para alertas, salidas, lotes e historial con comunicación por red. | Despliegue independiente por dominio. | Sobre-ingeniería para un comercio local; introduce latencia de red (`QA-02`) y transacciones distribuidas complejas (`QA-01`). |

## 3. Decisión

**Se decide:** Adoptar **Arquitectura Hexagonal (Puertos y Adaptadores) en TypeScript** organizando el código en `src/domain`, `src/application` (`ports/in`, `ports/out`, `use-cases`, `errors.ts`), `src/adapters` (`in/http`, `out/persistence`) y `src/bootstrap`, respaldada por reglas estáticas en `.dependency-cruiser.cjs`.

**Justificación:** Esta arquitectura resuelve directamente `QA-05`, `QA-06` y la tensión `T-03`: mantiene `src/domain/models.ts` libre de excepciones y frameworks, invierte las dependencias hacia el núcleo mediante contratos explícitos y centraliza la traducción de errores en `errorHandler.ts`.

## 4. Consecuencias

### Positivas

- Las reglas puras (`seleccionarLoteFEFO`, `evaluarEstadoLote`) son deterministas, reutilizables y completamente independientes de la infraestructura (`QA-05`).
- El cumplimiento de las fronteras arquitectónicas se audita de forma automática con `npm run architecture:check`.
- Todas las respuestas de error HTTP siguen un contrato uniforme `{ error, code }` (`400`, `403`, `404`, `409`, `422`, `503`), cumpliendo `QA-06`.

### Costos o consecuencias negativas

- Incrementa el número de archivos y contratos respecto a un monolito simple para mantener las interfaces de entrada y salida separadas.

### Riesgos y mitigaciones

| Riesgo | Mitigación / responsable |
|---|---|
| Violación accidental de dependencias entre capas (ej. `domain` importando `application` o `adapters`). | Ejecución obligatoria de `npm run architecture:check` (`.dependency-cruiser.cjs`) antes de cada commit (Responsable: Mathias Veloz). |

## 5. Verificación y condiciones para revisar la decisión

- **Evidencia para comprobarla:** Ejecución de `npm run architecture:check` (`0` violaciones), `npm run build` (`tsc`) y `npm test` (`4/4` suites aprobadas).
- **Resultado esperado:** Grafo de dependencias dirigido estrictamente hacia `domain` y `application/ports`, sin ciclos ni acoplamiento a infraestructura.
- **Se revisará esta ADR si:** El sistema escala hacia múltiples comercios independientes que requieran procesamiento distribuido basado en eventos.

## 6. Trazabilidad y referencias

- **Driver(s):** `QA-05`, `QA-06`, `CU-02`, `R-01`, `R-02`, `T-03`.
- **Sección de la iteración ADD:** `docs/add/iteracion-1.md` (Secciones 4, 5 y 8).
- **Archivos/código afectados o previstos:** `.dependency-cruiser.cjs`, `src/domain/models.ts`, `src/application/ports/in/StockAlertUseCases.ts`, `src/application/ports/out/StockRepository.ts`, `src/bootstrap/app.ts`.
- **Fuentes consultadas:** Criterio 1 Parte 1 y Parte 2 de StockAlert Web; guía de modularidad y `dependency-cruiser`.