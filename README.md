# MFEOS05 Engineering Portfolio MVP

## Instalación sin CLI local
Extraer el ZIP. Subir los archivos y carpetas a la raíz del repositorio público mfeos05.github.io mediante GitHub Web. Comprobar que .github/workflows/deploy.yml existe; si el navegador omite carpetas ocultas, crear ese archivo manualmente con Add file > Create new file y copiar su contenido. Pages > Source: GitHub Actions. En Actions > Portfolio Pages > Run workflow, ejecutar en main si no se inició automáticamente. Revisar logs y Settings > Pages.

Para publicar un proyecto, copiar portfolio.example.json como portfolio.json en la raíz de su repositorio público, adaptar los campos y confirmar el commit. El siguiente workflow lo incorpora. No publicar secretos. Para retirar un proyecto, desactivar portfolio.enabled y ejecutar el workflow inmediatamente; si falla, el sitio anterior permanece publicado y debe retirarse manualmente si es necesario.

## Alcance y límites
MVP: Astro, CSS nativo, catálogo, fichas, filtros, sincronización y Pages. No incluye React/Tailwind, Pagefind, radar, releases, caché ni auditoría completa. No se verificó la instalación npm ni el build en el entorno de generación. La primera ejecución en Actions es el gate de validación. Dependencia Astro fijada provisionalmente; revisar avisos y generar/commitear package-lock.json antes de producción, cambiar npm install a npm ci. Actions usan etiquetas mayores, pendientes de fijar SHA. Sin licencia hasta aprobación. No se han publicado cambios en GitHub.
