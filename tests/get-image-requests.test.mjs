import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { CraftushStorage, cloudflareStore } from '../cloudflare/storage.js';
import worker from '../cloudflare/worker.js';
import { connection, ImageQueue } from '../scripts/imagegen-queue.mjs';

const SITE = 'https://tusharmondal01.github.io';
const OWNER = { 'x-admin-password': 'get-images-fixture-owner' };
const ORIGINAL = '/api/image-requests';
const GET_IMAGES = '/api/get-image-requests';
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEklEQVR4nGOUq7jEwMDAxAAGABBWAWw4iy1UAAAAAElFTkSuQmCC';

async function fixture(settings = {}, overrides = {}) {
  const objects = new Map(), databases = [];
  const namespace = { idFromName: name => name, get(name) {
    if (!objects.has(name)) {
      const database = new DatabaseSync(':memory:'); databases.push(database);
      const storage = {
        sql: { exec(query, ...args) {
          const statement = database.prepare(query);
          const rows = query.startsWith('SELECT') ? statement.all(...args) : (statement.run(...args), []);
          return { toArray: () => rows };
        } },
        transactionSync(callback) {
          database.exec('BEGIN');
          try { const result = callback(); database.exec('COMMIT'); return result; }
          catch (error) { database.exec('ROLLBACK'); throw error; }
        },
      };
      objects.set(name, new CraftushStorage({ storage }));
    }
    return objects.get(name);
  } };
  const environment = { CRAFTUSH_DATA: namespace, ADMIN_PASSWORD: OWNER['x-admin-password'], ALLOWED_ORIGINS: SITE, ...overrides };
  const store = cloudflareStore(namespace);
  await store.setJSON('settings', { teamCode: 'original-code', getImagesTeamCode: 'get-code', ...settings });
  const call = (path, body, headers = OWNER) => worker.fetch(new Request('https://fixture-api.example' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { origin: SITE, 'content-type': 'application/json', 'cf-connecting-ip': '192.0.2.61', ...headers },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }), environment);
  return { call, store, objects, close: () => databases.forEach(database => database.close()) };
}
const brief = (title = 'A prompt file', submissionId = crypto.randomUUID()) => ({
  action: 'create', submissionId, name: 'Contributor', title, width: 1080, height: 864, styleNotes: '',
  items: [
    { title: 'First scene', prompt: 'Only a red fox in a snowy forest.\nPreserve this exact second line.', filename: 'first-scene.png' },
    { title: 'Second scene', prompt: 'An entirely different blue underwater city.', filename: 'second-scene.png' },
  ],
});
async function pair(f, path) {
  const response = await f.call(path, { action: 'pair', name: 'Fixture owner computer' });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.apiPath, path);
  return { ...result, headers: { 'x-image-runner': result.runnerToken } };
}

test('Get Images code saves independently and neither team code authorizes the other queue', async () => {
  const f = await fixture();
  try {
    const saved = await f.call('/api/admin', { action: 'saveGetImagesCode', code: '  new-get-code  ' });
    assert.equal(saved.status, 200);
    const view = await saved.json();
    assert.equal(view.getImagesTeamCode, 'new-get-code'); assert.equal(view.teamCode, 'original-code');
    assert.equal((await f.call(GET_IMAGES, brief(), { 'x-team-code': 'original-code' })).status, 401);
    assert.equal((await f.call(ORIGINAL, brief(), { 'x-team-code': 'new-get-code' })).status, 401);
    assert.equal((await f.call(GET_IMAGES, brief(), { 'x-team-code': 'new-get-code' })).status, 201);
    assert.equal((await f.call(ORIGINAL, brief(), { 'x-team-code': 'original-code' })).status, 201);
    await f.call('/api/admin', { action: 'saveGetImagesCode', code: '' });
    assert.equal((await f.call(GET_IMAGES, brief(), { 'x-team-code': 'new-get-code' })).status, 401);
    assert.equal((await f.call(ORIGINAL, brief(), { 'x-team-code': 'original-code' })).status, 201);
    const meta = await (await f.call(GET_IMAGES + '?action=meta', undefined, {})).json();
    assert.equal(meta.teamConfigured, false); assert.equal(meta.uploadPolicy, 'local_folder');
    assert.equal(meta.generationConcurrency, 1); assert.equal(meta.historyVisibility, 'owner_only');
    assert(!JSON.stringify(meta).includes('original-code'));
  } finally { f.close(); }
});

test('ten contributors keep independent prompts in Get Images without changing node 06 requests or assets', async () => {
  const f = await fixture();
  try {
    const sharedId = crypto.randomUUID(), original = brief('Existing node 06 request', sharedId);
    original.reference = { base64: PNG, mime: 'image/png', name: 'reference.png' };
    const created = await (await f.call(ORIGINAL, original)).json();
    const bodies = Array.from({ length: 10 }, (_, index) => ({ ...brief('Contributor ' + index, index === 0 ? sharedId : crypto.randomUUID()), name: 'Person ' + index }));
    const responses = await Promise.all(bodies.map(body => f.call(GET_IMAGES, body, { 'x-team-code': 'get-code' })));
    assert(responses.every(response => response.status === 201));
    const getList = await (await f.call(GET_IMAGES + '?action=list')).json();
    const oldList = await (await f.call(ORIGINAL + '?action=list')).json();
    assert.equal(getList.total, 10); assert.equal(oldList.total, 1);
    assert.equal(oldList.requests[0].title, original.title);
    const detail = await (await f.call(GET_IMAGES + '?action=detail&id=' + sharedId)).json();
    assert.deepEqual(detail.request.items.map(({ title, prompt, filename }) => ({ title, prompt, filename })), bodies[0].items);
    const oldDetail = await (await f.call(ORIGINAL + '?action=detail&id=' + sharedId)).json();
    assert.equal(oldDetail.request.title, original.title);
    const ref = created.request.references[0];
    assert.equal((await f.call(GET_IMAGES + '?action=asset&id=' + sharedId + '&assetId=' + ref.assetId)).status, 404);
    assert.equal((await f.call(ORIGINAL + '?action=asset&id=' + sharedId + '&assetId=' + ref.assetId)).status, 200);
    const hidden = await (await f.call(GET_IMAGES + '?action=list', undefined, { 'x-team-code': 'get-code' })).json();
    assert.equal(hidden.requests.length, 0); assert.equal(hidden.historyRestricted, true);
    assert(f.objects.has('craftush-v17')); assert(f.objects.has('craftush-v17-get-images'));
  } finally { f.close(); }
});

test('Get Images pairing, claims and revocation cannot use or revoke node 06 authorization', async () => {
  const f = await fixture();
  try {
    const oldRequest = brief('Original'), getRequest = brief('Get Images');
    await f.call(ORIGINAL, oldRequest); await f.call(GET_IMAGES, getRequest);
    const oldRunner = await pair(f, ORIGINAL), getRunner = await pair(f, GET_IMAGES);
    assert.notEqual(oldRunner.runnerId, getRunner.runnerId); assert.notEqual(oldRunner.runnerToken, getRunner.runnerToken);
    assert.equal((await f.call(GET_IMAGES + '?action=runnerMeta', undefined, oldRunner.headers)).status, 401);
    assert.equal((await f.call(ORIGINAL + '?action=runnerMeta', undefined, getRunner.headers)).status, 401);
    const oldClaim = await (await f.call(ORIGINAL, { action: 'claimBatch', batchId: crypto.randomUUID(), requestId: oldRequest.submissionId }, oldRunner.headers)).json();
    const getClaim = await (await f.call(GET_IMAGES, { action: 'claimBatch', batchId: crypto.randomUUID(), requestId: getRequest.submissionId }, getRunner.headers)).json();
    assert.equal(oldClaim.requestId, oldRequest.submissionId); assert.equal(getClaim.requestId, getRequest.submissionId);
    assert.deepEqual(getClaim.jobs.map(job => job.prompt), getRequest.items.map(item => item.prompt));
    assert.equal((await f.call(GET_IMAGES + '?action=runnerBatch&batchId=' + oldClaim.batchId, undefined, getRunner.headers)).status, 403);
    const start = await f.call(GET_IMAGES, { action: 'startBatch', batchId: getClaim.batchId }, getRunner.headers);
    assert.equal(start.status, 200); assert.equal((await start.json()).canGenerate, true);
    const repeated = await (await f.call(GET_IMAGES, { action: 'startBatch', batchId: getClaim.batchId }, getRunner.headers)).json();
    assert.equal(repeated.canGenerate, false); assert.equal(repeated.duplicate, true);
    await f.call(GET_IMAGES, { action: 'revoke' });
    assert.equal((await f.call(GET_IMAGES + '?action=runnerMeta', undefined, getRunner.headers)).status, 401);
    assert.equal((await f.call(ORIGINAL + '?action=runnerMeta', undefined, oldRunner.headers)).status, 200);
    assert.equal((await f.call(ORIGINAL, { action: 'startBatch', batchId: oldClaim.batchId }, oldRunner.headers)).status, 200);
  } finally { f.close(); }
});

test('Get Images visibility, request quotas and CORS remain separate from node 06', async () => {
  const f = await fixture({ dashboard: { cards: { images: { enabled: false }, get: { enabled: true } } } }, { RATE_LIMIT_REQUESTS_MINUTE: '1' });
  try {
    assert.equal((await f.call(ORIGINAL, brief(), { 'x-team-code': 'original-code' })).status, 403);
    assert.equal((await f.call(GET_IMAGES, brief(), { 'x-team-code': 'get-code' })).status, 201);
    const next = await f.call(GET_IMAGES, brief(), { 'x-team-code': 'get-code' });
    assert.equal(next.status, 429);
    await f.store.setJSON('settings', { teamCode: 'original-code', getImagesTeamCode: 'get-code' });
    // The original route has consumed one rejected operation of its own; use
    // another client to verify equal independent quota allowances in both queues.
    const other = { 'cf-connecting-ip': '192.0.2.62' };
    assert.equal((await f.call(GET_IMAGES, brief(), { ...other, 'x-team-code': 'get-code' })).status, 201);
    assert.equal((await f.call(ORIGINAL, brief(), { ...other, 'x-team-code': 'original-code' })).status, 201);
    assert.equal((await f.call(GET_IMAGES, brief(), { ...other, 'x-team-code': 'get-code' })).status, 429);
    assert.equal((await f.call(ORIGINAL, brief(), { ...other, 'x-team-code': 'original-code' })).status, 429);
    const denied = await f.call(GET_IMAGES + '?action=meta', undefined, { origin: 'https://untrusted.example' });
    assert.equal(denied.status, 403); assert.equal(denied.headers.get('access-control-allow-origin'), null);
    const accepted = await f.call(GET_IMAGES + '?action=meta', undefined, {});
    assert.equal(accepted.headers.get('access-control-allow-origin'), SITE);
  } finally { f.close(); }
});

test('native queue transport accepts only the two fixed image routes and keeps Get Images tokens on its route', async () => {
  const config = { version: 1, backendURL: 'https://fixture-api.example', apiPath: GET_IMAGES, runnerId: crypto.randomUUID(), runnerToken: 'ir_' + 'a'.repeat(64) };
  assert.equal(connection(config).apiPath, GET_IMAGES);
  assert.equal(connection({ ...config, apiPath: ORIGINAL }).apiPath, ORIGINAL);
  for (const apiPath of ['/api/admin', '/api/get-image-requests/extra', '/api/get-image-requests?other=1', 'https://other.example/api/image-requests']) assert.throws(() => connection({ ...config, apiPath }));
  let calls = 0;
  const queue = new ImageQueue(config, '.', { fetchImpl: async (url, options) => {
    calls++; assert.equal(new URL(url).pathname, GET_IMAGES); assert.equal(new URL(url).origin, config.backendURL);
    assert.equal(options.headers['X-Image-Runner'], config.runnerToken); assert.equal(options.redirect, 'error');
    assert.equal(options.headers['X-Admin-Password'], undefined); assert.equal(options.headers['X-Team-Code'], undefined);
    return Response.json({ generator: { paired: true } });
  } });
  assert.equal((await queue.api(null, { action: 'runnerMeta' })).generator.paired, true);
  assert.equal(calls, 1);
});
