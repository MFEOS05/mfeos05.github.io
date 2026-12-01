// Valida src/data/catalog.json antes de compilar (PRD 000, sección 7, paso 8).
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const REPO_URL = /^https:\/\/github\.com\/MFEOS05\/[A-Za-z0-9._-]+$/;
const CATEGORIES = ['frontend', 'backend', 'ai', 'architecture', 'security', 'research', 'other'];
const STATUSES = ['planned', 'development', 'beta', 'stable', 'maintenance', 'archived'];
const isHttps = v => typeof v === 'string' && /^https:\/\/\S+$/.test(v);

/** Devuelve la lista de problemas del catálogo; vacía si es publicable. */
export function catalogErrors(catalog) {
  const out = [];
  if (!catalog || typeof catalog !== 'object' || Array.isArray(catalog)) return ['el catálogo no es un objeto'];
  if (catalog.syncedAt !== null && Number.isNaN(Date.parse(catalog.syncedAt))) out.push('syncedAt no es una fecha');
  if (!Array.isArray(catalog.projects)) return [...out, 'projects no es una lista'];
  if (catalog.errors !== undefined && !Array.isArray(catalog.errors)) out.push('errors no es una lista');
  const seen = new Set();
  catalog.projects.forEach((p, i) => {
    const at = `projects[${i}]${p?.slug ? ` (${p.slug})` : ''}`;
    if (!p || typeof p !== 'object') return out.push(`${at}: no es un objeto`);
    if (typeof p.slug !== 'string' || !SLUG.test(p.slug) || p.slug.length > 100) out.push(`${at}: slug no válido`);
    else if (seen.has(p.slug)) out.push(`${at}: slug duplicado`);
    else seen.add(p.slug);
    if (typeof p.name !== 'string' || !p.name.trim()) out.push(`${at}: falta name`);
    if (typeof p.description !== 'string') out.push(`${at}: falta description`);
    if (!CATEGORIES.includes(p.category)) out.push(`${at}: category no válida`);
    if (!STATUSES.includes(p.status)) out.push(`${at}: status no válido`);
    if (!Array.isArray(p.technologies) || !p.technologies.every(t => typeof t === 'string')) out.push(`${at}: technologies no válido`);
    if (typeof p.url !== 'string' || !REPO_URL.test(p.url)) out.push(`${at}: url fuera de github.com/MFEOS05`);
    if (p.demoUrl != null && !isHttps(p.demoUrl)) out.push(`${at}: demoUrl no es HTTPS`);
    if (p.docs !== undefined && !(Array.isArray(p.docs) && p.docs.every(d => d && typeof d.title === 'string' && isHttps(d.url)))) out.push(`${at}: docs no válido`);
  });
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = new URL('../src/data/catalog.json', import.meta.url);
  let problems;
  try {
    problems = catalogErrors(JSON.parse(await readFile(file, 'utf8')));
  } catch (error) {
    problems = [`no se puede leer el catálogo: ${error.message}`];
  }
  if (problems.length) {
    console.error('Catálogo no válido:\n- ' + problems.join('\n- '));
    process.exitCode = 1;
  } else {
    console.log('Catálogo válido.');
  }
}
