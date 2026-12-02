import visualsAutomation from '../netlify/lib/visuals-automation.js';
import narrationSession from '../netlify/lib/narration-session.js';
import admin from '../netlify/edge-functions/admin.js';
import runware from '../netlify/edge-functions/runware.js';
import tools from '../netlify/edge-functions/tools.js';
import thumbnail from '../netlify/edge-functions/thumbnail.js';
import documentary from '../netlify/edge-functions/documentary.js';
import media from '../netlify/edge-functions/documentary-media.js';
import bridge from '../netlify/edge-functions/chatgpt-bridge.js';
import { createChatGPTMCP } from '../netlify/lib/chatgpt-mcp.js';
import { activeKey, env, json, openStore, readSettings, safeEqual } from '../netlify/lib/shared.js';
import { withRuntime } from '../netlify/lib/runtime-context.js';
import { cloudflareStore } from './storage.js';
import { publicRateLimits, requestRateLimiter } from './rate-limit.js';
import { createImageRequestsHandler } from './image-requests.js';
import batchImageMedia from '../netlify/edge-functions/batch-image-media.js';
export { CraftushStorage } from './storage.js';

const mcp = createChatGPTMCP(bridge, {
  projectPage: () => (env('PUBLIC_SITE_URL') || 'https://tusharmondal01.github.io/Craftush').replace(/\/+$/, '') + '/chatgpt/',
});
const imageRequests = createImageRequestsHandler({ openStore, readSettings, env, safeEqual, json });
const getImageRequests = createImageRequestsHandler({ openStore, readSettings, env, safeEqual, json,
  cardId: 'get', teamCodeKey: 'getImagesTeamCode', apiPath: '/api/get-image-requests' });
const routes = new Map([
  ['/api/documentary-session', narrationSession],
  ['/api/visuals-automation', visualsAutomation],
  ['/api/admin', admin], ['/api/runware', runware], ['/api/tools', tools],
  ['/api/thumbnail', thumbnail], ['/thumbnail', thumbnail],
  ['/api/documentary', documentary], ['/api/documentary-media', media],
  ['/api/chatgpt-bridge', bridge], ['/api/chatgpt-mcp', mcp],
  ['/api/image-requests', imageRequests],
  ['/api/get-image-requests', getImageRequests],
  ['/api/batch-image-media', batchImageMedia],
]);
const error = (code, message, status) => json({ errors: [{ code, message }] }, status);

function allowedOrigin(request, environment) {
  const origin = request.headers.get('origin');
  if (!origin) return '';
  const allowed = new Set([new URL(request.url).origin]);
  for (const value of String(environment.ALLOWED_ORIGINS || 'https://tusharmondal01.github.io').split(',')) {
    try { allowed.add(new URL(value.trim()).origin); } catch { /* invalid entries never permit an origin */ }
  }
  if (new URL(request.url).pathname === '/api/chatgpt-mcp') allowed.add('https://chatgpt.com');
  return allowed.has(origin) ? origin : null;
}

function headersFor(response, origin) {
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  if (origin) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.append('Vary', 'Origin');
    headers.set('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Password, X-Team-Code, X-Image-Runner, Accept, MCP-Protocol-Version, MCP-Session-Id, Last-Event-ID');
    headers.set('Access-Control-Expose-Headers', 'X-Media-Total, X-Media-Next, MCP-Session-Id, Retry-After');
    headers.set('Access-Control-Max-Age', '600');
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request, environment) {
    const origin = allowedOrigin(request, environment);
    if (origin === null) return error('ORIGIN_NOT_ALLOWED', 'This website is not allowed to use the Craftush backend.', 403);
    const path = new URL(request.url).pathname.replace(/\/$/, '');
    if (path === '' && request.method === 'GET') {
      const site = environment.PUBLIC_SITE_URL || 'https://tusharmondal01.github.io/Craftush';
      return headersFor(Response.redirect(site.replace(/\/+$/, '') + '/', 302), origin);
    }
    const handler = routes.get(path);
    if (!handler && path !== '/api/health') return headersFor(error('NOT_FOUND', 'Unknown Craftush API route.', 404), origin);
    if (request.method === 'OPTIONS') return headersFor(new Response(null, { status: 204 }), origin);
    try {
      const store = cloudflareStore(environment.CRAFTUSH_DATA, path === '/api/get-image-requests' ? { imageQueueName: 'craftush-v17-get-images' } : undefined);
      const limiter = requestRateLimiter(request, environment);
      return await withRuntime(environment, store, async () => {
        let response;
        if (path === '/api/health') {
          if (request.method !== 'GET') response = error('METHOD_NOT_ALLOWED', 'Method not allowed.', 405);
          else {
            const settings = await readSettings(openStore());
            const adminConfigured = !!env('ADMIN_PASSWORD');
            response = json({ ok: adminConfigured, version: '17', storage: 'connected', adminConfigured,
              runwareConfigured: !!activeKey(settings), rateLimiting: publicRateLimits(environment) }, adminConfigured ? 200 : 503);
          }
        } else {
          if (((path === '/api/admin' && request.method === 'POST') || (['/api/image-requests', '/api/get-image-requests'].includes(path) && request.headers.has('x-admin-password'))) && env('ADMIN_PASSWORD') &&
              !safeEqual(request.headers.get('x-admin-password') || '', env('ADMIN_PASSWORD'))) {
            const blocked = await limiter.admin();
            if (blocked) return headersFor(blocked, origin);
          }
          if (path === '/api/image-requests' || path === '/api/get-image-requests') {
            const owner = !!env('ADMIN_PASSWORD') && safeEqual(request.headers.get('x-admin-password') || '', env('ADMIN_PASSWORD'));
            const blocked = await limiter.imageRequests(request.method === 'POST', owner, path === '/api/get-image-requests' ? 'get' : 'images');
            if (blocked) return headersFor(blocked, origin);
          }
          if(path==='/api/batch-image-media'){const blocked=await limiter.imageRequests(false);if(blocked)return headersFor(blocked,origin);}
          if (path === '/api/visuals-automation' || path === '/api/documentary-session') { const blocked = await limiter.imageRequests(false); if (blocked) return headersFor(blocked, origin); }
          response = await handler(request);
        }
        return headersFor(response, origin);
      }, { limitRunware: tasks => limiter.runware(tasks) });
    } catch {
      // Do not expose exception text, provider credentials or private values.
      return headersFor(error('BACKEND_STORAGE_UNAVAILABLE', 'Cloudflare private storage is unavailable. Check the CRAFTUSH_DATA binding and retry.', 503), origin);
    }
  },
};
