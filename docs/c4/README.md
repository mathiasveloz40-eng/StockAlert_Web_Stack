# Vistas C4 · Arquitectura Hexagonal · StockAlert Web

Las vistas describen el sistema **StockAlert Web** en TypeScript (`Express` + `PostgreSQL`).

| Nivel | Contenido | Imagen |
|---|---|---|
| 1 · Contexto | Administrador (`ADMIN`), Encargado (`ENCARGADO`) y StockAlert Web. | [SVG](01-contexto.svg) · [PNG](01-contexto.png) |
| 2 · Contenedores | API Node.js/Express/TS (`puerto 3000`) y PostgreSQL 16 (`stockalert_db`, `puerto 5433`). | [SVG](02-contenedores.svg) · [PNG](02-contenedores.png) |
| 3 · Componentes | Colaboración en ejecución dentro de la API. | [SVG](03-componentes.svg) · [PNG](03-componentes.png) |
| 4 · Código | Flujo de salidas FEFO, puertos, errores de aplicación y adaptadores en TypeScript. | [SVG](04-codigo.svg) · [PNG](04-codigo.png) |

## Regenerar las vistas

Con Graphviz (`dot`) disponible en el `PATH`, ejecuta desde esta carpeta:

```powershell
.\generar-vistas.ps1
```
