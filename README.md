# StockAlert Web — Arquitectura Hexagonal (Arquitectura de Software)

Sistema web centralizado para el control de inventario por lotes, registro ágil de salidas bajo criterio **FEFO** (*First Expired, First Out*) y alertas tempranas de vencimiento y stock crítico en pequeños comercios.

## Arquitectura y Estructura del Proyecto

El sistema utiliza **Arquitectura Hexagonal (Ports & Adapters)**:

- `db/init/001_create_stockalert.sql`: Esquema relacional PostgreSQL (`productos`, `lotes`, `movimientos`, `auditoria`) con restricción `CHECK (saldo >= 0)` y datos semilla.
- `src/domain/`: Modelos y reglas puras independientes de frameworks.
- `src/application/`: Puertos primarios/secundarios, errores y casos de uso.
- `src/adapters/in/http/`: Controlador, rutas, RBAC y traducción HTTP.
- `src/adapters/out/persistence/`: Adaptadores PostgreSQL e InMemory.
- `src/bootstrap/`: Composition Root y arranque de Express.
- `docs/openapi.yaml`: Especificación OpenAPI 3.0 de los endpoints.
- `docs/bitacora.md`: Registro de incrementos y trazabilidad con los drivers arquitectónicos.
- `tests/`: Pruebas unitarias, de persistencia y de API con Vitest y Supertest.

## Requisitos Previos

- **Node.js** v18 o superior
- **Docker** y **Docker Compose**

## Instalación y Ejecución

1. **Clonar el repositorio y entrar al directorio:**
   ```bash
   git clone [https://github.com/mathiasveloz40-eng/StockAlert_Web_Stack.git](https://github.com/mathiasveloz40-eng/StockAlert_Web_Stack.git)
   cd StockAlert_Web_Stack