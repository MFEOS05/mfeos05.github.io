# ADR-005 — Validación del manifiesto con JSON Schema y Ajv

**Estado:** propuesto · **Fecha:** 2026-12-01 · **Fase:** 003 (Discovery y schema)

## Contexto
El PRD 000 (§6) exige validar `portfolio.json` con JSON Schema: campos requeridos, enumerados, límites de longitud, URLs HTTPS y rechazo de propiedades desconocidas. La validación previa era una condición escrita a mano dentro del script de sincronización, sin esquema publicado y sin motivo de rechazo.

## Decisión
- El contrato vive en `schemas/portfolio.schema.json` (draft 2020-12) y es la única fuente de reglas del manifiesto.
- Se valida con Ajv 8 en modo estricto, como dependencia de desarrollo fijada en el lockfile. Solo se usa durante el build; no llega al navegador.
- Las URLs se comprueban además con `URL` (protocolo `https:` y sin credenciales), en lugar de añadir `ajv-formats`.
- Un manifiesto no válido excluye ese repositorio y deja el motivo en `errors` del snapshot. Un fallo que impida verificar la autorización (error de API, límite de peticiones, tiempo de espera) o un slug duplicado detiene la sincronización sin escribir el catálogo, de modo que sigue publicado el último despliegue correcto (ADR-004).

## Consecuencias
- Una dependencia más que revisar en las actualizaciones.
- `scripts/validate-catalog.mjs` comprueba el snapshot sin dependencias antes de compilar (`npm run check`).
- Pendiente de esta fase: lenguajes y releases por API con caché y ETag (§7.4) y comprobación de enlaces (§7.7).
