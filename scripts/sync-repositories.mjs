// Discovery engine del portfolio MFEOS05 (PRD 000, secciones 6 y 7).
// Enumera los repositorios públicos de la organización, lee su portfolio.json
// y genera src/data/catalog.json. Solo se publica lo que está autorizado de
// forma explícita; ante cualquier duda sobre la autorización, se detiene.
import {readFile, writeFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';

export const ORG = 'MFEOS05';
export const SELF = 'mfeos05.github.io';
export const CATALOG_SCHEMA_VERSION = 1;
export const MAX_MANIFEST_BYTES = 16384;
const MAX_PAGES = 100;
const PER_PAGE = 100;
const TIMEOUT_MS = 20000;
const CATALOG_URL = new URL('../src/data/catalog.json', import.meta.url);

const schema = JSON.parse(await readFile(new URL('../schemas/portfolio.schema.json', import.meta.url), 'utf8'));
const validateManifest = new Ajv2020({allErrors: true, strict: true}).compile(schema);

export class SyncError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'SyncError';
  }
}

/** Un repositorio es candidato solo si GitHub lo declara público sin ambigüedad. */
export function isCandidate(repo) {
  return Boolean(repo) && typeof repo.name === 'string' && repo.private === false &&
    repo.visibility === 'public' && repo.name.toLowerCase() !== SELF;
}

function isHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

/** Valida un manifiesto contra el esquema. Devuelve la lista de motivos de rechazo. */
export function manifestErrors(manifest) {
  if (!validateManifest(manifest)) {
    return validateManifest.errors.map(e => `${e.instancePath || '/'} ${e.message}`);
  }
  const urls = [manifest.demoUrl, ...(manifest.docs ?? []).map(d => d.url)].filter(u => u != null);
  return urls.filter(u => !isHttpsUrl(u)).map(u => `URL no válida: ${u}`);
}

/**
 * Convierte repositorio + manifiesto en una entrada de catálogo, o null si no
 * debe publicarse. Los datos de GitHub (licencia, fechas, archivado) vienen de
 * la API; el manifiesto no puede alterarlos ni se inventan valores ausentes.
 */
export function normalize(repo, manifest) {
  if (!isCandidate(repo) || manifestErrors(manifest).length || manifest.portfolio.enabled !== true) return null;
  const license = repo.license?.spdx_id;
  return {
    slug: manifest.slug,
    name: manifest.name.trim(),
    description: manifest.description,
    category: manifest.category,
    status: repo.archived ? 'archived' : manifest.status,
    technologies: manifest.technologies,
    featured: manifest.featured === true,
    url: `https://github.com/${ORG}/${encodeURIComponent(repo.name)}`,
    repository: repo.name,
    license: license && license !== 'NOASSERTION' ? license : null,
    docs: manifest.docs ?? [],
    demoUrl: manifest.demoUrl ?? null,
    updatedAt: repo.pushed_at ?? repo.updated_at ?? null
  };
}

function createApi(fetchImpl, token) {
  return async function api(path, {optional = false} = {}) {
    let response;
    try {
      response = await fetchImpl('https://api.github.com' + path, {
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'mfeos05-portfolio-sync',
          ...(token ? {Authorization: `Bearer ${token}`} : {})
        }
      });
    } catch (cause) {
      const reason = cause?.name === 'TimeoutError' || cause?.name === 'AbortError' ? 'tiempo de espera agotado' : 'fallo de red';
      throw new SyncError(`GitHub API: ${reason} en ${path}`, {cause});
    }
    if (optional && response.status === 404) return null;
    if (response.status === 429 || (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0')) {
      const reset = Number(response.headers.get('x-ratelimit-reset'));
      const when = Number.isFinite(reset) && reset > 0 ? ` (se restablece ${new Date(reset * 1000).toISOString()})` : '';
      throw new SyncError(`GitHub API: límite de peticiones alcanzado en ${path}${when}`);
    }
    if (!response.ok) throw new SyncError(`GitHub API ${response.status}: ${path}`);
    return response.json();
  };
}

/**
 * Construye el snapshot del catálogo. Lanza SyncError si no puede verificarse
 * la autorización de algún repositorio: en ese caso no se escribe nada y el
 * despliegue anterior sigue en pie (ADR-004).
 */
export async function buildCatalog({fetchImpl = fetch, token = process.env.GITHUB_TOKEN, now = () => new Date()} = {}) {
  const api = createApi(fetchImpl, token);
  const repos = [];
  for (let page = 1; ; page++) {
    if (page > MAX_PAGES) throw new SyncError('Límite de paginación superado');
    const batch = await api(`/orgs/${ORG}/repos?type=public&per_page=${PER_PAGE}&page=${page}`);
    if (!Array.isArray(batch)) throw new SyncError('Respuesta no válida al enumerar repositorios');
    repos.push(...batch);
    if (batch.length < PER_PAGE) break;
  }

  const projects = [];
  const errors = [];
  const owners = new Map();
  const candidates = repos.filter(isCandidate).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  for (const repo of candidates) {
    const file = await api(`/repos/${ORG}/${encodeURIComponent(repo.name)}/contents/portfolio.json`, {optional: true});
    if (file === null) continue; // sin manifiesto: no autorizado, no es un error
    const reject = reason => errors.push({repository: repo.name, reason});
    if (file.type !== 'file' || file.encoding !== 'base64' || typeof file.content !== 'string') { reject('portfolio.json no es un archivo legible'); continue; }
    if (!(file.size <= MAX_MANIFEST_BYTES)) { reject(`portfolio.json supera ${MAX_MANIFEST_BYTES} bytes`); continue; }
    let manifest;
    try {
      manifest = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));
    } catch {
      reject('portfolio.json no es JSON válido');
      continue;
    }
    const problems = manifestErrors(manifest);
    if (problems.length) { reject(`manifiesto no válido: ${problems.slice(0, 5).join('; ')}`); continue; }
    const project = normalize(repo, manifest);
    if (!project) continue; // opt-out explícito
    if (owners.has(project.slug)) throw new SyncError(`Slug duplicado "${project.slug}" en ${owners.get(project.slug)} y ${repo.name}`);
    owners.set(project.slug, repo.name);
    projects.push(project);
  }

  projects.sort((a, b) => a.slug.localeCompare(b.slug, 'en'));
  return {
    schemaVersion: CATALOG_SCHEMA_VERSION,
    syncedAt: now().toISOString(),
    source: {organization: ORG, api: 'https://api.github.com', repositoriesScanned: candidates.length},
    projects,
    errors
  };
}

export async function sync(options = {}) {
  const catalog = await buildCatalog(options);
  await writeFile(options.output ?? CATALOG_URL, JSON.stringify(catalog, null, 2) + '\n');
  return catalog;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const catalog = await sync();
    console.log(`Catálogo: ${catalog.projects.length} proyectos de ${catalog.source.repositoriesScanned} repositorios públicos revisados.`);
    for (const e of catalog.errors) console.warn(`Excluido ${e.repository}: ${e.reason}`);
  } catch (error) {
    console.error(`Sincronización detenida; se conserva el catálogo anterior. ${error.message}`);
    process.exitCode = 1;
  }
}
