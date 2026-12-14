# ADR-001: Adoptar Arquitectura Hexagonal

Se adopta Ports & Adapters para aislar el dominio y los casos de uso de Express y PostgreSQL.

Consecuencias: mayor mantenibilidad, pruebas unitarias con InMemory y sustitucion de infraestructura sin modificar el nucleo.
