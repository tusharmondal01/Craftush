import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createContext, runInContext } from 'node:vm';
import { parseHTML } from 'linkedom';
import { adaptPagesText } from '../scripts/build-github-pages.mjs';

const html = await readFile(new URL('../public/admin/index.html', import.meta.url), 'utf8');
const script = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].find(match => match[2].includes('function renderDashboard'))[2];
function view() {
  return { key: { set: false }, teamCode: 'original-code', getImagesTeamCode: 'get-only-code', usage: {}, textList: [], version: '17', comfy: null,
    dashboard: { cards: { visuals: { title: 'Visuals', desc: 'Visuals description', enabled: true }, comfy: { title: 'Videos', desc: 'Video description', enabled: true }, documentary: { title: 'Documentary', desc: 'Documentary description', enabled: true }, batch: { title: 'Batch Images', desc: 'Original batch description', enabled: true }, get: { title: 'Get Images', desc: 'Independent prompt queue', enabled: true }, images: { title: 'Image Generator', desc: 'Original queue', enabled: true } }, thumb: null, comfyFile: null } };
}
function browser(fetch, initial = view()) {
  const { document, window } = parseHTML(html);
  const $ = id => document.getElementById(id);
  for (const node of document.querySelectorAll('*')) node.focus = () => {};
  const context = createContext({ document, window, fetch, CustomEvent: window.CustomEvent, sessionStorage: { getItem: () => '', setItem() {}, removeItem() {} }, console, confirm: () => true });
  runInContext(script, context);
  context.initial = initial;
  runInContext("PW = 'owner-password'; showPanel(initial);", context);
  return { $, document, context, click(id) { $(id).dispatchEvent(new window.Event('click', { bubbles: true })); } };
}
async function until(predicate) {
  for (let n = 0; n < 100; n++) { if (predicate()) return; await new Promise(resolve => setTimeout(resolve, 5)); }
  assert.fail('Admin save did not finish');
}

test('Admin renders a separate private Get Images code and card without replacing the existing team controls', () => {
  const initial = view();
  const app = browser(() => assert.fail('Rendering must not write settings'), initial);
  assert.equal(app.$('code').value, 'original-code');
  assert.equal(app.$('getImagesCode').value, 'get-only-code');
  assert.equal(app.$('getImagesCode').getAttribute('type'), 'password');
  assert.equal(app.$('getImagesCodePill').textContent, 'Required');
  assert(app.document.querySelector('.toolrow[data-id="get"] .name').textContent.includes('05 · Get Images'));
  assert.equal(app.document.querySelector('.toolrow[data-id="get"] a').getAttribute('href'), '/get-images/');
  assert.equal(app.document.querySelector('.toolrow[data-id="batch"]'), null, 'the old Batch card is not reinstated');
  assert.equal(initial.dashboard.cards.batch.enabled, true, 'original Batch settings are preserved');
  assert(app.$('saveCode')); assert(app.$('saveGetImagesCode'));
});

test('saving either access code calls only its own action and preserves the other code', async () => {
  const calls = []; let current = view();
  const app = browser(async (path, options) => {
    assert.equal(path, '/api/admin'); assert.equal(options.headers['x-admin-password'], 'owner-password');
    const body = JSON.parse(options.body); calls.push(body);
    if (body.action === 'saveGetImagesCode') current = { ...current, getImagesTeamCode: body.code };
    else if (body.action === 'saveCode') current = { ...current, teamCode: body.code };
    else assert.fail(body.action);
    return Response.json(current);
  });
  app.$('getImagesCode').value = 'new-get-code'; app.click('saveGetImagesCode');
  await until(() => app.$('getImagesCodeStatus').textContent.startsWith('Saved.'));
  assert.deepEqual(calls[0], { action: 'saveGetImagesCode', code: 'new-get-code' });
  assert.equal(app.$('code').value, 'original-code');
  assert.equal(app.$('getImagesCode').value, 'new-get-code');
  app.$('code').value = 'new-original-code'; app.click('saveCode');
  await until(() => app.$('codeStatus').textContent.startsWith('Saved.'));
  assert.deepEqual(calls[1], { action: 'saveCode', code: 'new-original-code' });
  assert.equal(app.$('getImagesCode').value, 'new-get-code');
});

test('an unset Get Images code pauses only that tool and old Admin views get a safe named fallback', async () => {
  const initial = view(); delete initial.getImagesTeamCode; delete initial.dashboard.cards.get;
  const app = browser(async (_path, options) => {
    assert.deepEqual(JSON.parse(options.body), { action: 'saveGetImagesCode', code: '' });
    return Response.json({ ...initial, getImagesTeamCode: '' });
  }, initial);
  assert.equal(app.$('getImagesCodePill').textContent, 'Not set');
  assert.equal(app.document.querySelector('.toolrow[data-id="get"] .ct').value, 'Get Images');
  app.click('saveGetImagesCode');
  await until(() => app.$('getImagesCodeStatus').textContent.includes('requests are paused'));
  assert.equal(app.$('code').value, 'original-code');
});

test('an expired Admin session clears the private Get Images field', async () => {
  const app = browser(async () => Response.json({ errors: [{ message: 'Expired' }] }, { status: 401 }));
  app.click('saveGetImagesCode');
  await until(() => app.$('loginStatus').textContent.includes('session ended'));
  assert.equal(app.$('getImagesCode').value, '');
  assert.equal(app.$('panel').hidden, true);
});

test('Pages rewrites Get Images links in Admin JavaScript as well as HTML without changing API destinations', () => {
  const adapted = adaptPagesText(html, '/Craftush', 'html', 'https://backend.example');
  const document = parseHTML(adapted).document;
  assert.equal(document.querySelector('#admin-get-images-access a').getAttribute('href'), '/Craftush/get-images/');
  const main = [...adapted.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].find(match => match[2].includes('function renderDashboard'))[2];
  assert(main.includes("get: '/Craftush/get-images/'"));
  assert(main.includes("batch: '/Craftush/batch-images/'"));
  assert(main.includes("window.craftushAPI('/api/admin'"));
});
