# ADR-002: Usar un puerto de salida para persistencia

Los casos de uso dependen de `StockRepository` y no de clases de PostgreSQL.

Consecuencias: los repositorios externos pueden reemplazarse y las reglas FEFO quedan en el nucleo.
