# 000 — MFEOS05 Engineering Portfolio OS

**Versión:** 1.0 · **Fecha:** 2026-11-30 · **Estado:** propuesta para implementación

## 1. Visión y alcance
Construir un portfolio público de ingeniería que evolucione con la organización MFEOS05, sin depender de una cuenta personal ni de un servidor dedicado. Repositorio objetivo: `MFEOS05/mfeos05.github.io`. URL prevista: `https://mfeos05.github.io/`. El acceso de escritura del conector ChatGPT no está disponible; la implementación se realizará mediante GitHub Web o Codespaces autorizado por el propietario.

Objetivos: descubrir proyectos autorizados, presentar su madurez y documentación, facilitar búsqueda y navegación, publicar decisiones arquitectónicas y experimentos reproducibles, mantener información actualizada y evitar exposición accidental de contenido privado.

No objetivos del MVP: autenticación pública, backend permanente, publicación de repositorios privados, ejecución arbitraria de código, recopilación de datos personales, generación automática de afirmaciones técnicas no verificadas.

## 2. Usuarios y experiencia
- Visitante: entender el ecosistema y encontrar proyectos por categoría, tecnología y estado.
- Ingeniero: consultar documentación, ADR, versiones, demos y benchmarks.
- Mantenedor: incorporar proyectos mediante metadatos versionados, revisar errores y publicar cambios.
- Responsable técnico: revisar decisiones, costes y vigencia de información.

## 3. Arquitectura y decisiones
Astro con salida estática, TypeScript estricto, React únicamente para islas interactivas, Tailwind CSS, MDX local de confianza, Pagefind para búsqueda estática, Mermaid para diagramas revisados. GitHub REST API durante el build, nunca tokens en el cliente. GitHub Actions para CI/CD y sincronización. Seleccionar versiones estables compatibles al implementar, fijar lockfile y registrar ADR. No asumir versiones ni precios vigentes sin verificar.

ADR-001: Astro frente a Next.js por predominio de contenido estático y menor complejidad operativa. ADR-002: catálogo generado en build, no llamadas API obligatorias en navegador. ADR-003: opt-in explícito y repositorios públicos exclusivamente. ADR-004: conservar último catálogo válido ante fallos de sincronización, con fecha de vigencia visible; no publicar si no existe snapshot válido.

## 4. Información y navegación
| Ruta | Función | Fase |
|---|---|---|
| / | Presentación, proyectos destacados, novedades | MVP |
| /projects/ | Catálogo con filtros y búsqueda | MVP |
| /projects/[slug]/ | Ficha, estado, tecnologías, enlaces, versión | MVP |
| /frameworks/ | Frontend, Backend, AI y arquitectura integrada | MVP |
| /docs/ | PRD, ADR, guías autorizadas | 2 |
| /research/ | Investigación con fuentes y fechas | 2 |
| /radar/ | Tecnologías, costes, cambios y recomendaciones | 3 |
| /benchmarks/ | Resultados reproducibles y metodología | 3 |
| /playground/ | Demos estáticas aisladas | 3 |
| /roadmap/ | Hitos y estado real | 2 |
| /changelog/ | Historial de cambios | 2 |

Los frameworks mencionados son categorías planificadas, no repositorios cuya existencia se haya comprobado. No mostrar cifras, estrellas, releases ni estados ficticios.

## 5. Design system
Identidad MFEOS05: fondo oscuro azul petróleo, acento cian, superficies neutras, tipografía sans legible y monoespaciada para código. Logotipo cuadrado, navegación responsive, tarjetas con jerarquía uniforme, tema claro/oscuro, respeto a prefers-reduced-motion. WCAG 2.2 AA como objetivo; navegación por teclado, foco visible, contraste comprobado, landmarks y textos alternativos. No usar animaciones que dificulten lectura. Idioma inicial español con arquitectura preparada para inglés. SEO con canonical, sitemap, metadatos Open Graph y títulos únicos.

## 6. Contrato de publicación
Cada repositorio autorizado puede contener `portfolio.json` en su rama por defecto:

```json
{
  "schemaVersion": 1,
  "slug": "modern-frontend-engineering-os",
  "name": "Modern Frontend Engineering OS",
  "description": "Framework de decisiones de ingeniería frontend",
  "category": "frontend",
  "status": "development",
  "technologies": ["TypeScript", "React"],
  "featured": true,
  "portfolio": {"enabled": true, "showMetrics": true},
  "docs": [],
  "demoUrl": null
}
```

Validar con JSON Schema: campos requeridos, slug único, límites de longitud, categorías y estados enumerados (planned, development, beta, stable, maintenance, archived), URLs HTTPS válidas, sin propiedades desconocidas. El manifiesto no puede alterar la visibilidad real de GitHub. Licencia, fecha de actualización y release se obtienen de la API cuando estén disponibles. No inventar valores ausentes.

## 7. Discovery engine
1. Enumerar repositorios públicos de MFEOS05 con paginación y timeout.
2. Excluir repositorios privados, el propio portfolio y repositorios sin autorización explícita en el manifiesto.
3. Descargar exclusivamente metadatos autorizados, con límite de tamaño y validación de esquema.
4. Consultar lenguajes y releases con caché, ETag y tratamiento de límites de API.
5. Normalizar, ordenar de forma determinista y detectar duplicados.
6. Generar snapshot JSON con timestamp, procedencia, versión de esquema y errores.
7. Validar enlaces y contenido; no ejecutar scripts ni MDX procedente de repositorios remotos.
8. Compilar y publicar únicamente un catálogo válido.

Los repositorios archivados pueden mostrarse etiquetados si siguen autorizados. Una revocación confirmada elimina el proyecto del siguiente despliegue. Ante fallos que impidan verificar la autorización de un proyecto, excluirlo del nuevo build o detener el despliegue; no reutilizar datos cuya autorización sea incierta. El snapshot anterior puede conservarse para errores no relacionados con visibilidad o autorización, con indicador de antigüedad.

## 8. Actualización tecnológica
Registro de tecnologías con versión observada, fecha, fuente oficial, licencia, modelo de precios, moneda, región, unidad de facturación y estado de soporte. Radar: adopt, trial, assess, hold. Diferenciar hechos de recomendaciones. Comparar cambios con snapshot anterior y generar propuestas de PR para revisión humana. No cambiar arquitectura ni dependencias mayores automáticamente. Revisar semanalmente releases, EOL, avisos de seguridad y cambios de precio. Los precios sin verificación se marcan como desconocidos. Benchmarks incluyen hardware, versiones, dataset, configuración, repeticiones y fecha.

## 9. Estructura
```text
mfeos05.github.io/
  .github/workflows/deploy.yml
  .github/workflows/quality.yml
  public/branding/
  src/components/
  src/layouts/
  src/pages/
  src/content/
  src/data/
  src/styles/
  scripts/sync-repositories.mjs
  scripts/validate-catalog.mjs
  schemas/portfolio.schema.json
  tests/
  astro.config.mjs
  package.json
  package-lock.json
  README.md
  AGENTS.md
  docs/adr/
```

## 10. CI/CD
Workflow de despliegue: push a main, workflow_dispatch y schedule cada seis horas (UTC, ejecución no garantizada a minuto exacto). Checkout, setup de Node LTS compatible, npm ci, sincronización, validación, astro check, tests, build, Pagefind, comprobación de enlaces internos, upload-pages-artifact de dist y deploy-pages. Separar permisos de build (contents: read) y deploy (pages: write, id-token: write). Usar environment github-pages, concurrency para evitar despliegues simultáneos y versiones de Actions verificadas y fijadas por SHA cuando sea viable. El GITHUB_TOKEN se utiliza solo en runner; comprobar acceso a endpoints públicos y límites. No usar PAT personal para MVP. No desplegar PR no confiables. No incluir secretos ni datos internos en artefactos.

Scripts mínimos: `npm run dev`, `npm run sync`, `npm run check`, `npm test`, `npm run build`, `npm run preview`. Build reproducible con lockfile. En fallos conservar último despliegue correcto; rollback mediante revert y nuevo build validado.

## 11. Seguridad y privacidad
Threat model: XSS mediante README o manifiestos, SSRF por enlaces, supply chain, exposición de secretos, repositorios privados, manipulación de métricas y workflows. Renderizar texto remoto escapado, prohibir HTML remoto sin sanitización, restringir destinos de descarga, no seguir redirecciones arbitrarias, limitar tamaño y tiempo, revisar dependencias y permisos. GitHub Pages no ofrece control arbitrario de cabeceras HTTP: aplicar medidas compatibles y documentar limitaciones. No publicar datos sensibles ni usar analítica invasiva. Revisar licencia antes de copiar contenido de terceros; enlazar por defecto. La licencia MIT para el código propio requiere aprobación del propietario.

## 12. Calidad y aceptación
- Build limpio desde checkout con npm ci y sin secretos personales.
- Home, catálogo y fichas navegables en móvil y escritorio.
- Fixture de repositorio público opt-in aparece; privado, opt-out e inválido no aparecen.
- Paginación, rate limit, timeout, slug duplicado, revocación y catálogo vacío probados.
- Búsqueda indexada y filtros funcionales; enlaces internos sin errores.
- Sin vulnerabilidades críticas conocidas sin tratamiento documentado; análisis de dependencias y secretos.
- Lighthouse objetivo >=90 en rendimiento, accesibilidad, buenas prácticas y SEO en home y catálogo, bajo condiciones documentadas; no afirmar resultados hasta medirlos.
- Pruebas automatizadas de accesibilidad y revisión manual de teclado.
- Primer despliegue exitoso y comprobación HTTP de la URL pública por el propietario.
- Fecha de sincronización visible y ausencia de métricas inventadas.

## 13. Roadmap y entregables
| Fase | Entregable | Gate |
|---|---|---|
| 001 | Identidad, layout, ADR y scaffold | build local |
| 002 | Home, catálogo y fichas | navegación y responsive |
| 003 | Discovery y schema | tests de autorización y fallos |
| 004 | CI/CD y primer Pages | despliegue comprobado |
| 005 | Docs, búsqueda, changelog | indexación y enlaces |
| 006 | Radar y actualización | fuentes y revisión humana |
| 007 | Benchmarks y demos | reproducibilidad y aislamiento |
| 008 | Hardening y operación | quality gates y rollback |

MVP = 001–004 más búsqueda básica. Estimación orientativa: 3–6 jornadas de ingeniería, no compromiso de calendario. Infraestructura inicial potencialmente 0 EUR/mes con repositorio público y cuotas aplicables de GitHub; Codespaces, dominios y servicios externos pueden generar costes. Verificar límites y precios oficiales antes de habilitarlos.

## 14. Ejecución sin CLI local
1. Confirmar repositorio público `MFEOS05/mfeos05.github.io` y Pages Source = GitHub Actions.
2. Abrir Code > Codespaces > Create codespace on main, si la organización lo permite y se aceptan sus cuotas. Alternativa: editor web github.dev para editar y GitHub Actions para compilar.
3. Incorporar este PRD a la raíz del repositorio.
4. Implementar fases 001–004 en rama `feat/portfolio-mvp`; revisar PR y fusionar.
5. Abrir Actions, verificar workflow y revisar URL en Settings > Pages.
6. Añadir manifiestos a los proyectos públicos que se quieran mostrar.

## 15. Instrucciones para Codex / AGENTS.md
Leer este PRD antes de modificar código. Inspeccionar repositorio existente y preservar archivos útiles. No asumir permisos ni inventar repositorios. Crear ADR para decisiones relevantes. Mantener TypeScript estricto, componentes accesibles, scripts deterministas, tests y lockfile. No usar credenciales personales ni publicar contenido privado. No instalar servicios externos de pago sin aprobación. Ejecutar checks y reportar resultados reales, archivos modificados, riesgos y pasos pendientes. Trabajar por PR; no fusionar ni desplegar sin autorización del propietario. Entregar MVP funcional antes de ampliar radar y demos.

## 16. Decisiones pendientes
Confirmar licencia, idioma secundario, logotipo definitivo, repositorios autorizados y disponibilidad/cuotas de Codespaces. No se ha inspeccionado el contenido real de MFEOS05 ni verificado Pages directamente. Este documento es una especificación, no una aplicación implementada ni un despliegue ejecutado.
