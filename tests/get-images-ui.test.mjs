import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { webcrypto } from 'node:crypto';
import { createContext, runInContext } from 'node:vm';
import { parseHTML } from 'linkedom';
import { parsePromptText, readPromptFile } from '../public/get-images/prompts.js';
import { adaptPagesText } from '../scripts/build-github-pages.mjs';

const html = await readFile(new URL('../public/get-images/index.html', import.meta.url), 'utf8');
const importer = (await readFile(new URL('../public/get-images/app.js', import.meta.url), 'utf8'))
  .replace(/^import .*;\r?\n/, '').replace(/await import\([^\n]+\);\s*$/, '');
const shared = await readFile(new URL('../public/images/app.js', import.meta.url), 'utf8');

function browser(fetch) {
  const { document, window } = parseHTML(html);
  const $ = id => document.getElementById(id);
  Object.defineProperty(window.HTMLSelectElement.prototype, 'value', {
    configurable: true,
    get() { return this.testSelectedValue ?? this.querySelector('option')?.value ?? ''; },
    set(value) { this.testSelectedValue = String(value); },
  });
  for (const node of document.querySelectorAll('*')) { node.scrollIntoView = () => {}; node.focus = () => {}; }
  for (const node of document.querySelectorAll('input[type=file]')) node.files = [];
  const initialValues = [...document.querySelectorAll('input,textarea')].map(node => [node, node.value]);
  $('requestForm').reset = () => {
    for (const [node, value] of initialValues) node.value = value;
    for (const node of document.querySelectorAll('input[type=file]')) node.files = [];
  };
  const downloads = [], objectURLs = new Map();
  class LocalURL extends URL {}
  LocalURL.createObjectURL = blob => { const url = 'blob:' + webcrypto.randomUUID(); objectURLs.set(url, blob); return url; };
  LocalURL.revokeObjectURL = url => objectURLs.delete(url);
  window.HTMLAnchorElement.prototype.click = function () { downloads.push({ name: this.download, blob: objectURLs.get(this.href) }); };
  window.confirm = () => true;
  const context = createContext({ document, window, fetch, URL: LocalURL, URLSearchParams, AbortSignal,
    crypto: webcrypto, TextEncoder, parsePromptText, readPromptFile, Blob,
    FileReader: class {}, setTimeout: () => 1, clearTimeout() {}, navigator: { clipboard: { writeText: async () => {} } } });
  runInContext(importer, context);
  runInContext(shared, context);
  return { $, document, downloads,
    event(id, type = 'submit') { $(id).dispatchEvent(new window.Event(type, { bubbles: true, cancelable: true })); },
  };
}
const json = data => Response.json(data);
async function until(predicate, description) {
  for (let n = 0; n < 200; n++) { if (predicate()) return; await new Promise(resolve => setTimeout(resolve, 5)); }
  assert.fail('Timed out: ' + description);
}
async function signIn(app, role = 'team') {
  await until(() => !app.$('accessButton').disabled, 'queue metadata');
  app.$('accessRole').value = role; app.event('accessRole', 'change');
  app.$('credential').value = role === 'owner' ? 'owner-secret' : 'get-team-code'; app.event('accessForm');
  await until(() => !app.$('workspace').hidden, 'access');
}
function preview(app, text, format = 'paragraphs') {
  app.$('promptText').value = text; app.event('promptText', 'input');
  app.$('promptFormat').value = format; app.event('promptFormat', 'change');
  app.event('previewPrompts', 'click');
}

test('numbered TXT keeps each multiline prompt separate without dropping internal paragraphs', () => {
  const text = '\uFEFFPrompt 1: A quiet forest.\r\nInclude the words "Explore".\r\n\r\nKeep a low camera angle.\r\nPrompt 2: A ceramic cup in a bright studio.';
  const items = parsePromptText(text, 'numbered');
  assert.deepEqual(items, [
    { title: 'Image 001', prompt: 'A quiet forest.\nInclude the words "Explore".\n\nKeep a low camera angle.' },
    { title: 'Image 002', prompt: 'A ceramic cup in a bright studio.' },
  ]);
  assert.equal(parsePromptText('One\n\nTwo', 'whole')[0].prompt, 'One\n\nTwo');
  assert.deepEqual(parsePromptText('One\n\nTwo', 'paragraphs').map(x => x.prompt), ['One', 'Two']);
  assert.deepEqual(parsePromptText('One\nTwo\n', 'lines').map(x => x.prompt), ['One', 'Two']);
});

test('invalid, ambiguous and oversized prompt collections are rejected instead of silently truncated', async () => {
  assert.throws(() => parsePromptText(''), /at least one/);
  assert.throws(() => parsePromptText('Intro\n1. Image', 'numbered'), /Start each numbered/);
  assert.throws(() => parsePromptText('1. First\n1. Again', 'numbered'), /repeated/);
  assert.throws(() => parsePromptText('1.\n2. Next', 'numbered'), /non-empty/);
  assert.throws(() => parsePromptText(Array.from({ length: 201 }, (_, i) => 'Image ' + i).join('\n'), 'lines'), /up to 200/);
  assert.throws(() => parsePromptText('a'.repeat(20001), 'whole'), /20,000/);
  assert.throws(() => parsePromptText('a'.repeat(1024 * 1024 + 1)), /1 MB/);
  assert.throws(() => parsePromptText('hello\0world'), /plain-text/);
  await assert.rejects(() => readPromptFile({ name: 'notes.json', size: 20 }), /\.txt/);
  await assert.rejects(() => readPromptFile({ name: 'notes.txt', size: 0 }), /non-empty/);
  await assert.rejects(() => readPromptFile({ name: 'notes.txt', size: 2, arrayBuffer: async () => new Uint8Array([255, 255]).buffer }), /UTF-8/);
  assert.equal(await readPromptFile({ name: 'NOTES.TXT', size: 5, arrayBuffer: async () => new TextEncoder().encode('hello').buffer }), 'hello');
});

test('TXT preview and submission preserve independent prompts and use only the isolated Get Images queue', async () => {
  const calls = [], saved = [];
  const app = browser(async (path, options) => {
    assert(path.startsWith('/api/get-image-requests'), path);
    const body = options.body ? JSON.parse(options.body) : null;
    const action = body?.action ?? new URL('https://site.test' + path).searchParams.get('action');
    calls.push(action);
    if (action === 'meta') return json({ enabled: true, teamConfigured: true, checkMode: 'manual', generator: { paired: true } });
    if (action === 'access') return json({ role: 'team' });
    if (action === 'create') { saved.push(body); return json({ acknowledgement: { id: body.submissionId, accepted: true } }); }
    assert.fail('Unexpected action: ' + action);
  });
  await signIn(app);
  const source = '1. A forest with the sign <img src=x onerror=alert(1)>.\nKeep the text exact.\n\n2. A studio photograph of a blue cup.';
  app.$('promptFile').files = [{ name: 'brief.txt', size: source.length, arrayBuffer: async () => new TextEncoder().encode(source).buffer }];
  app.event('promptFile', 'change');
  await until(() => app.$('promptText').value === source, 'TXT loaded');
  assert.equal(app.$('submitRequest').disabled, true);
  app.$('promptFormat').value = 'numbered'; app.event('promptFormat', 'change'); app.event('previewPrompts', 'click');
  assert.equal(app.$('promptPreviewList').children.length, 2);
  assert.equal(app.$('promptPreviewList').querySelector('img'), null, 'prompt markup is displayed as text');
  app.$('requesterName').value = 'Riya'; app.$('projectTitle').value = 'Launch images';
  app.event('requestForm');
  await until(() => saved.length === 1 && app.$('requestMessage').textContent.includes('Request accepted'), 'save confirmation');
  assert.deepEqual(saved[0].items.map(item => ({ title: item.title, prompt: item.prompt })), parsePromptText(source, 'numbered'));
  assert.equal(saved[0].aspectPolicy, 'prompt');
  assert.equal(Object.hasOwn(saved[0], 'width'), false); assert.equal(Object.hasOwn(saved[0], 'height'), false);
  assert.equal(app.$('promptText').value, ''); assert.equal(app.$('promptPreview').hidden, true);
  assert.equal(app.$('queueSection').hidden, true, 'contributors have no owner archive');
  assert.deepEqual(calls, ['meta', 'access', 'create'], 'submitting never claims or starts image generation');
});

test('mixed prompt ratios submit independently without global size controls or dimensions', async () => {
  const saved = [];
  const app = browser(async (path, options) => {
    const body = options.body ? JSON.parse(options.body) : null;
    const action = body?.action ?? new URL('https://site.test' + path).searchParams.get('action');
    if (action === 'meta') return json({ enabled: true, teamConfigured: true, aspectPolicy: 'prompt', generator: {} });
    if (action === 'access') return json({ role: 'team' });
    if (action === 'create') { saved.push(body); return json({ acknowledgement: { id: body.submissionId, accepted: true } }); }
    assert.fail(action);
  });
  await signIn(app);
  assert.equal(app.$('imageWidth'), null); assert.equal(app.$('imageHeight'), null);
  app.$('requesterName').value = 'Riya'; app.$('projectTitle').value = 'Different shapes';
  const prompts = ['A vertical forest photograph, 9:16.', 'A wide ocean photograph, 16:9.', 'A square ceramic cup photograph, 1:1.', 'A quiet garden with no size specified.'];
  preview(app, prompts.join('\n\n')); app.event('requestForm');
  await until(() => saved.length === 1, 'mixed-ratio submission');
  assert.deepEqual(saved[0].items.map(item => item.prompt), prompts);
  assert.equal(saved[0].aspectPolicy, 'prompt');
  assert.equal(Object.hasOwn(saved[0], 'width'), false); assert.equal(Object.hasOwn(saved[0], 'height'), false);
});

test('legacy Get request details and exported prompts do not impose the old shared dimensions', async () => {
  const id = webcrypto.randomUUID();
  const batch = { id, name: 'Riya', title: 'Mixed ratios', status: 'queued', width: 1080, height: 864, styleNotes: 'Warm light, 9:16.', createdAt: new Date().toISOString(), references: [], results: [],
    items: [{ id: '1', title: 'Image 001', prompt: 'A wide ocean, 16:9.', filename: 'ocean.png' }, { id: '2', title: 'Image 002', prompt: 'A square cup, 1:1.', filename: 'cup.png' }] };
  const app = browser(async (path, options) => {
    const action = new URL('https://site.test' + path).searchParams.get('action');
    if (action === 'meta') return json({ enabled: true, teamConfigured: true, uploadPolicy: 'local_folder', generator: {} });
    if (action === 'list') return json({ requests: [{ ...batch, itemCount: 2, resultCount: 0 }], total: 1 });
    if (action === 'detail') return json({ request: batch });
    assert.fail(action);
  });
  await signIn(app, 'owner');
  await until(() => app.$('queueList').querySelector('button'), 'owner queue');
  app.$('queueList').querySelector('button').click();
  await until(() => !app.$('detailSection').hidden, 'legacy request details');
  assert.match(app.$('detailMeta').textContent, /Aspect ratio follows each prompt/);
  assert(!app.$('detailMeta').textContent.includes('1080'));
  const text = app.$('detailItems').textContent;
  assert.match(text, /wide ocean, 16:9/); assert.match(text, /square cup, 1:1/);
  assert.match(text, /size instructions override shared style notes/);
  assert(!text.includes('Requested output: 1080'));
  app.event('downloadBrief', 'click');
  const brief = await app.downloads[0].blob.text();
  assert.match(brief, /individual image prompt/); assert(!brief.includes('1080 × 864'));
});

test('editing after preview blocks submission and uncertain saves retry the same prompt snapshot and request ID', async () => {
  const attempts = []; let first = true;
  const app = browser(async (path, options) => {
    const body = options.body ? JSON.parse(options.body) : null;
    const action = body?.action ?? new URL('https://site.test' + path).searchParams.get('action');
    if (action === 'meta') return json({ enabled: true, teamConfigured: true, generator: {} });
    if (action === 'access') return json({ role: 'team' });
    if (action === 'create') { attempts.push(body); if (first) { first = false; throw new Error('Network lost'); } return json({ acknowledgement: { id: body.submissionId, accepted: true }, duplicate: true }); }
    assert.fail(action);
  });
  await signIn(app);
  app.$('requesterName').value = 'Riya'; app.$('projectTitle').value = 'Draft';
  preview(app, 'Original image');
  app.$('promptText').value = 'Changed image'; app.event('promptText', 'input');
  app.event('requestForm');
  assert.match(app.$('requestMessage').textContent, /Preview/); assert.equal(attempts.length, 0);
  app.event('previewPrompts', 'click'); app.event('requestForm');
  await until(() => app.$('pendingSubmission').hidden === false && app.$('requestMessage').textContent.includes('not been confirmed'), 'uncertain save');
  assert.equal(app.$('promptText').disabled, true); assert.equal(app.$('promptFormat').disabled, true);
  assert.equal(app.$('previewPrompts').disabled, true);
  app.event('retrySubmission', 'click');
  await until(() => attempts.length === 2 && app.$('pendingSubmission').hidden, 'idempotent retry');
  assert.deepEqual(attempts[1], attempts[0]);
  assert.equal(attempts[0].items[0].prompt, 'Changed image');
});

test('Get Images pairing exports only its endpoint and a dedicated connection filename', async () => {
  const app = browser(async (path, options) => {
    assert(path.startsWith('/api/get-image-requests'));
    const body = options.body ? JSON.parse(options.body) : null;
    const action = body?.action ?? new URL('https://site.test' + path).searchParams.get('action');
    if (action === 'meta') return json({ enabled: true, teamConfigured: true, generator: { paired: false } });
    if (action === 'list') return json({ requests: [], total: 0 });
    if (action === 'pair') return json({ apiPath: '/api/get-image-requests', backendURL: 'https://craftush.tushar-mondal.workers.dev', runnerId: webcrypto.randomUUID(), runnerToken: 'ir_' + 'a'.repeat(64), generator: { paired: true } });
    assert.fail(action);
  });
  await signIn(app, 'owner'); app.event('pairGenerator', 'click');
  await until(() => !app.$('downloadPairing').hidden, 'pairing'); app.event('downloadPairing', 'click');
  assert.equal(app.downloads.length, 1);
  assert.equal(app.downloads[0].name, 'craftush-get-images-generator-connection.json');
  assert.equal(JSON.parse(await app.downloads[0].blob.text()).apiPath, '/api/get-image-requests');
});

test('Pages keeps the new page within Craftush and adapts both shared API endpoints without changing node06 defaults', () => {
  const page = parseHTML(adaptPagesText(html, '/Craftush', 'html')).document;
  assert.equal(page.querySelector('script[type=module]').getAttribute('src'), '/Craftush/get-images/app.js?v=20261203-prompt-aspect');
  assert.equal(page.querySelector('.logo').getAttribute('href'), '/Craftush/');
  assert.equal(page.body.dataset.requestApi, '/api/get-image-requests');
  const adapted = adaptPagesText(shared, '/Craftush', 'js');
  assert(adapted.includes("window.craftushAPI('/api/get-image-requests' + query, options)"));
  assert(adapted.includes("window.craftushAPI('/api/image-requests' + query, options)"));
});
