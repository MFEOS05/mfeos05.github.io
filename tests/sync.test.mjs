import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildCatalog, manifestErrors, normalize, SyncError} from '../scripts/sync-repositories.mjs';
import {catalogErrors} from '../scripts/validate-catalog.mjs';

const repo = (name, extra = {}) => ({name, private: false, visibility: 'public', archived: false, pushed_at: '2026-11-30T10:00:00Z', license: {spdx_id: 'MIT'}, ...extra});
const manifest = (extra = {}) => ({schemaVersion: 1, slug: 'example', name: 'Example', description: 'Example', category: 'ai', status: 'development', technologies: ['Python'], portfolio: {enabled: true}, ...extra});
const now = () => new Date('2026-12-01T00:00:00Z');

/** GitHub simulado: `repos` es la lista de la organización y `files` el portfolio.json de cada uno. */
function github({repos = [], files = {}, perPage = 100} = {}) {
  const calls = [];
  const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), {status, headers});
  const fetchImpl = async url => {
    const {pathname, searchParams} = new URL(url);
    calls.push(pathname + (searchParams.get('page') ? `?page=${searchParams.get('page')}` : ''));
    if (pathname === '/orgs/MFEOS05/repos') {
      const page = Number(searchParams.get('page'));
      return json(repos.slice((page - 1) * perPage, page * perPage));
    }
    const name = decodeURIComponent(pathname.split('/')[3]);
    if (!(name in files)) return json({message: 'Not Found'}, 404);
    const entry = files[name];
    if (entry instanceof Response) return entry;
    if (typeof entry === 'function') return entry();
    const text = typeof entry === 'string' ? entry : JSON.stringify(entry);
    return json({type: 'file', encoding: 'base64', size: Buffer.byteLength(text), content: Buffer.from(text).toString('base64')});
  };
  return {fetchImpl, calls, token: undefined, now};
}

test('normalize: público con opt-in', () => {
  const p = normalize(repo('example'), manifest());
  assert.equal(p.slug, 'example');
  assert.equal(p.license, 'MIT');
  assert.equal(p.url, 'https://github.com/MFEOS05/example');
});
test('normalize: privado', () => assert.equal(normalize(repo('x', {private: true}), manifest()), null));
test('normalize: visibilidad ausente', () => assert.equal(normalize(repo('x', {visibility: undefined}), manifest()), null));
test('normalize: opt-out', () => assert.equal(normalize(repo('x'), manifest({portfolio: {enabled: false}})), null));
test('normalize: sin manifiesto', () => assert.equal(normalize(repo('x'), null), null));
test('normalize: el propio portfolio', () => assert.equal(normalize(repo('MFEOS05.github.io'), manifest()), null));
test('normalize: archivado prevalece sobre el manifiesto', () => assert.equal(normalize(repo('x', {archived: true}), manifest()).status, 'archived'));
test('normalize: licencia desconocida no se inventa', () => {
  assert.equal(normalize(repo('x', {license: null}), manifest()).license, null);
  assert.equal(normalize(repo('x', {license: {spdx_id: 'NOASSERTION'}}), manifest()).license, null);
});

test('esquema: rechaza slug, propiedades desconocidas, enumerados y URLs no HTTPS', () => {
  assert.deepEqual(manifestErrors(manifest()), []);
  assert.deepEqual(manifestErrors(manifest({docs: [{title: 'Guía', url: 'https://example.org/doc'}], demoUrl: null, featured: true, portfolio: {enabled: true, showMetrics: true}})), []);
  for (const bad of [
    manifest({slug: '../x'}),
    manifest({extra: true}),
    manifest({category: 'marketing'}),
    manifest({status: 'done'}),
    manifest({schemaVersion: 2}),
    manifest({demoUrl: 'http://example.org'}),
    manifest({demoUrl: 'javascript:alert(1)'}),
    manifest({docs: [{title: 'x', url: 'https://user:pass@example.org'}]}),
    manifest({name: '   '}),
    manifest({technologies: 'Python'}),
    manifest({portfolio: {enabled: true, visibility: 'private'}}),
    null, [], 'texto'
  ]) assert.notEqual(manifestErrors(bad).length, 0, JSON.stringify(bad));
});

test('el ejemplo del repositorio cumple el esquema', async () => {
  const example = JSON.parse(await readFile(new URL('../portfolio.example.json', import.meta.url), 'utf8'));
  assert.deepEqual(manifestErrors(example), []);
});

test('sync: solo aparece el público con opt-in', async () => {
  const gh = github({
    repos: [repo('ok'), repo('secret', {private: true, visibility: 'private'}), repo('optout'), repo('invalid'), repo('nomanifest'), repo('mfeos05.github.io')],
    files: {ok: manifest({slug: 'ok'}), secret: manifest({slug: 'secret'}), optout: manifest({slug: 'optout', portfolio: {enabled: false}}), invalid: manifest({slug: 'Not Valid'}), 'mfeos05.github.io': manifest({slug: 'self'})}
  });
  const catalog = await buildCatalog(gh);
  assert.deepEqual(catalog.projects.map(p => p.slug), ['ok']);
  assert.deepEqual(catalog.errors.map(e => e.repository), ['invalid']);
  assert.equal(catalog.syncedAt, '2026-12-01T00:00:00.000Z');
  assert.equal(catalog.source.repositoriesScanned, 4);
  assert.ok(!gh.calls.some(c => c.includes('/secret/') || c.includes('/mfeos05.github.io/')), 'no se consulta lo privado ni el propio portfolio');
  assert.deepEqual(catalogErrors(catalog), []);
});

test('sync: paginación y orden determinista', async () => {
  const names = ['zeta', 'alfa', 'media'];
  // Página llena de 100 seguida de una parcial.
  const filler = Array.from({length: 100}, (_, i) => repo(`relleno-${String(i).padStart(3, '0')}`));
  const gh = github({repos: [...filler, ...names.map(n => repo(n))], files: Object.fromEntries(names.map(n => [n, manifest({slug: n})]))});
  const catalog = await buildCatalog(gh);
  assert.deepEqual(catalog.projects.map(p => p.slug), ['alfa', 'media', 'zeta']);
  assert.equal(catalog.source.repositoriesScanned, 103);
  assert.deepEqual(gh.calls.slice(0, 2), ['/orgs/MFEOS05/repos?page=1', '/orgs/MFEOS05/repos?page=2']);
});

test('sync: catálogo vacío es válido', async () => {
  const catalog = await buildCatalog(github());
  assert.deepEqual(catalog.projects, []);
  assert.deepEqual(catalogErrors(catalog), []);
});

test('sync: revocación elimina el proyecto en la siguiente ejecución', async () => {
  const repos = [repo('a'), repo('b')];
  const before = await buildCatalog(github({repos, files: {a: manifest({slug: 'a'}), b: manifest({slug: 'b'})}}));
  const optOut = await buildCatalog(github({repos, files: {a: manifest({slug: 'a'}), b: manifest({slug: 'b', portfolio: {enabled: false}})}}));
  const removed = await buildCatalog(github({repos, files: {a: manifest({slug: 'a'})}}));
  const madePrivate = await buildCatalog(github({repos: [repo('a'), repo('b', {private: true, visibility: 'private'})], files: {a: manifest({slug: 'a'}), b: manifest({slug: 'b'})}}));
  assert.deepEqual(before.projects.map(p => p.slug), ['a', 'b']);
  for (const c of [optOut, removed, madePrivate]) assert.deepEqual(c.projects.map(p => p.slug), ['a']);
});

test('sync: slug duplicado detiene la sincronización', async () => {
  const gh = github({repos: [repo('a'), repo('b')], files: {a: manifest({slug: 'same'}), b: manifest({slug: 'same'})}});
  await assert.rejects(buildCatalog(gh), e => e instanceof SyncError && /Slug duplicado "same" en a y b/.test(e.message));
});

test('sync: límite de peticiones detiene la sincronización', async () => {
  const limited = () => new Response('{}', {status: 403, headers: {'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1796083200'}});
  await assert.rejects(buildCatalog(github({repos: [repo('a')], files: {a: limited}})), /límite de peticiones/);
  await assert.rejects(buildCatalog(github({repos: [repo('a')], files: {a: new Response('{}', {status: 429})}})), /límite de peticiones/);
});

test('sync: si no se puede verificar la autorización, no se publica nada', async () => {
  await assert.rejects(buildCatalog(github({repos: [repo('a'), repo('b')], files: {a: manifest({slug: 'a'}), b: new Response('{}', {status: 500})}})), /GitHub API 500/);
});

test('sync: tiempo de espera agotado', async () => {
  const timeout = () => { throw new DOMException('The operation timed out', 'TimeoutError'); };
  await assert.rejects(buildCatalog(github({repos: [repo('a')], files: {a: timeout}})), e => e instanceof SyncError && /tiempo de espera agotado/.test(e.message));
});

test('sync: manifiesto demasiado grande o JSON roto se excluye con motivo', async () => {
  const big = JSON.stringify(manifest({slug: 'big', description: 'x'.repeat(400)})) + ' '.repeat(20000);
  const catalog = await buildCatalog(github({repos: [repo('big'), repo('broken')], files: {big, broken: '{no es json'}}));
  assert.deepEqual(catalog.projects, []);
  assert.deepEqual(catalog.errors.map(e => e.repository), ['big', 'broken']);
});

test('validate-catalog: detecta catálogos no publicables', () => {
  const p = normalize(repo('example'), manifest());
  assert.deepEqual(catalogErrors({syncedAt: null, projects: []}), []);
  assert.notEqual(catalogErrors({syncedAt: null}).length, 0);
  assert.notEqual(catalogErrors({syncedAt: 'ayer', projects: []}).length, 0);
  assert.notEqual(catalogErrors({syncedAt: null, projects: [p, p]}).length, 0);
  assert.notEqual(catalogErrors({syncedAt: null, projects: [{...p, url: 'https://evil.example/MFEOS05/x'}]}).length, 0);
  assert.notEqual(catalogErrors({syncedAt: null, projects: [{...p, demoUrl: 'http://x'}]}).length, 0);
});
