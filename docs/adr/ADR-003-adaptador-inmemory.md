# ADR-003: Incorporar adaptador InMemory

Se incorpora `InMemoryStockRepository` para ejecutar pruebas unitarias rapidas sin Docker.

Consecuencias: las pruebas pueden intercambiar la implementacion de salida y conservar el contrato del puerto.
