# Iteracion 1 - Migracion Hexagonal

## Objetivo
Separar el nucleo de StockAlert Web de HTTP y PostgreSQL mediante puertos y adaptadores.

## Cambios
- Dominio puro con modelos y reglas FEFO/alertas.
- Casos de uso desacoplados mediante `StockRepository`.
- Adaptador HTTP y adaptador PostgreSQL.
- Adaptador InMemory para pruebas unitarias.
- Composition Root para ensamblar puertos y adaptadores.

## Validacion
- `npm run build`
- `npm run architecture:check`
- `npm test`
