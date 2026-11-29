import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';
import { config } from '../src/config.js';
import { timings } from '../src/services/assistant.js';
import { api, makeListing, makeUser, tinyPng } from './helpers.js';

const defaultTimings = { ...timings };

describe('messaging', () => {
  it('keeps conversations private and tracks unread messages', async () => {
    const seller = await makeUser({ role: 'seller' });
    const buyer = await makeUser();
    const stranger = await makeUser();
    const listing = await makeListing(seller);

    const self = await api().post('/api/conversations').set(buyer.auth).send({ userId: buyer.user.id });
    assert.equal(self.status, 400);

    const start = await api().post('/api/conversations').set(buyer.auth).send({ userId: seller.user.id });
    assert.equal(start.status, 200);
    const conversationId = start.body.conversation.id;
    assert.equal(start.body.conversation.otherUser.id, seller.user.id);

    const reopen = await api().post('/api/conversations').set(seller.auth).send({ userId: buyer.user.id });
    assert.equal(reopen.body.conversation.id, conversationId);

    const sent = await api()
      .post(`/api/conversations/${conversationId}/messages`)
      .set(buyer.auth)
      .send({ body: 'Are the tomatoes fresh?', productId: listing.id });
    assert.equal(sent.status, 201);
    assert.equal(sent.body.message.product.name, 'Tomatoes');

    const snoop = await api().get(`/api/conversations/${conversationId}/messages`).set(stranger.auth);
    assert.equal(snoop.status, 404);
    const intrude = await api().post(`/api/conversations/${conversationId}/messages`).set(stranger.auth).send({ body: 'hi' });
    assert.equal(intrude.status, 404);

    const unread = await api().get('/api/conversations/unread-count').set(seller.auth);
    assert.equal(unread.body.count, 1);
    const list = await api().get('/api/conversations').set(seller.auth);
    assert.equal(list.body.items[0].unreadCount, 1);
    assert.equal(list.body.items[0].lastMessageText, 'Are the tomatoes fresh?');

    await api().post(`/api/conversations/${conversationId}/read`).set(seller.auth);
    const after = await api().get('/api/conversations/unread-count').set(seller.auth);
    assert.equal(after.body.count, 0);

    const history = await api().get(`/api/conversations/${conversationId}/messages`).set(seller.auth);
    assert.equal(history.body.items.length, 1);
    assert.ok(history.body.items[0].readAt);
  });
});

describe('reports and admin', () => {
  it('lets users report and admins moderate', async () => {
    const admin = await makeUser({ role: 'admin' });
    const seller = await makeUser({ role: 'seller' });
    const buyer = await makeUser();
    const listing = await makeListing(seller, { name: 'Suspicious gold' });

    const report = await api()
      .post('/api/reports')
      .set(buyer.auth)
      .send({ targetType: 'product', targetId: listing.id, reason: 'scam', details: 'Too good to be true' });
    assert.equal(report.status, 201);
    const dup = await api().post('/api/reports').set(buyer.auth).send({ targetType: 'product', targetId: listing.id, reason: 'scam' });
    assert.equal(dup.status, 409);
    const selfReport = await api().post('/api/reports').set(seller.auth).send({ targetType: 'product', targetId: listing.id, reason: 'other' });
    assert.equal(selfReport.status, 400);

    const forbidden = await api().get('/api/admin/stats').set(buyer.auth);
    assert.equal(forbidden.status, 403);

    const reports = await api().get('/api/admin/reports').query({ status: 'open' }).set(admin.auth);
    const found = reports.body.items.find((r) => r.id === report.body.report.id);
    assert.equal(found.target.name, 'Suspicious gold');

    const removed = await api().patch(`/api/admin/products/${listing.id}`).set(admin.auth).send({ status: 'removed' });
    assert.equal(removed.status, 200);
    const sellerRestore = await api().patch(`/api/products/${listing.id}`).set(seller.auth).send({ status: 'active' });
    assert.equal(sellerRestore.status, 404);

    const resolve = await api()
      .patch(`/api/admin/reports/${report.body.report.id}`)
      .set(admin.auth)
      .send({ status: 'resolved', adminNote: 'Listing removed' });
    assert.equal(resolve.body.report.resolvedById, admin.user.id);

    const suspend = await api().patch(`/api/admin/users/${seller.user.id}`).set(admin.auth).send({ status: 'suspended' });
    assert.equal(suspend.status, 200);
    const sellerMe = await api().get('/api/auth/me').set(seller.auth);
    assert.equal(sellerMe.status, 403);

    const suspendAdmin = await api().patch(`/api/admin/users/${admin.user.id}`).set(admin.auth).send({ status: 'suspended' });
    assert.equal(suspendAdmin.status, 400);

    const stats = await api().get('/api/admin/stats').set(admin.auth);
    assert.equal(stats.status, 200);
    assert.ok(stats.body.usersByRole.buyer >= 1);
  });
});

describe('assistant', () => {
  afterEach(() => {
    mock.restoreAll();
    config.gemini.apiKey = '';
    Object.assign(timings, defaultTimings);
  });

  const ask = (content) => api().post('/api/assistant/chat').send({ messages: [{ role: 'user', content }] });
  const geminiReply = (parts) => ({ candidates: [{ content: { role: 'model', parts } }] });
  const json = (body, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });

  /** Replaces fetch with scripted responses and records each request's model and body. */
  const scriptGemini = (responses) => {
    const requests = [];
    mock.method(globalThis, 'fetch', async (url, init) => {
      requests.push({ url, model: url.match(/models\/([^:]+):/)[1], body: JSON.parse(init.body), headers: init.headers });
      const next = responses.shift();
      return typeof next === 'function' ? next() : next;
    });
    return requests;
  };

  it('explains when it is not configured', async () => {
    const res = await ask('Hi');
    assert.equal(res.status, 503);
    assert.equal(res.body.details.code, 'not_configured');
  });

  it('searches the catalog through Gemini function calling', async () => {
    const seller = await makeUser({ role: 'seller' });
    await makeListing(seller, { name: 'Gum arabic', category: 'processed', price: 3000 });
    config.gemini.apiKey = 'test-key';

    const requests = [];
    const replies = [
      { candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'search_products', args: { query: 'gum arabic' } } }] } }] },
      { candidates: [{ content: { role: 'model', parts: [{ text: 'Gum arabic is 3000 CFA per kg.' }] } }] }
    ];
    mock.method(globalThis, 'fetch', async (url, init) => {
      requests.push({ url, body: JSON.parse(init.body), headers: init.headers });
      return new Response(JSON.stringify(replies.shift()), { status: 200 });
    });

    const res = await api()
      .post('/api/assistant/chat')
      .send({ messages: [{ role: 'assistant', content: 'Hello!' }, { role: 'user', content: 'Do you have gum arabic?' }] });

    assert.equal(res.status, 200);
    assert.equal(res.body.reply, 'Gum arabic is 3000 CFA per kg.');
    assert.equal(res.body.products[0].name, 'Gum arabic');
    assert.equal(requests.length, 2);
    assert.match(requests[0].url, /models\/gemini-test-main:generateContent$/);
    assert.equal(requests[0].headers['x-goog-api-key'], 'test-key');
    assert.equal(requests[0].body.contents[0].role, 'user');
    assert.equal(requests[0].body.generationConfig.thinkingConfig.thinkingLevel, 'minimal');
    assert.equal(requests[0].body.generationConfig.temperature, undefined);
    const toolTurn = requests[1].body.contents.at(-1);
    assert.equal(toolTurn.parts[0].functionResponse.name, 'search_products');
    assert.equal(toolTurn.parts[0].functionResponse.response.products[0].price, 3000);
  });

  it('falls back to the backup model when the main one is overloaded', async () => {
    config.gemini.apiKey = 'test-key';
    const requests = scriptGemini([
      json({ error: { status: 'UNAVAILABLE' } }, 503),
      json(geminiReply([{ text: 'Store tomatoes at room temperature.' }]))
    ]);

    const res = await ask('How do I store tomatoes?');
    assert.equal(res.status, 200);
    assert.equal(res.body.reply, 'Store tomatoes at room temperature.');
    assert.deepEqual(
      requests.map((r) => r.model),
      ['gemini-test-main', 'gemini-test-backup']
    );
  });

  it('restarts a half-finished answer from scratch on the backup model', async () => {
    config.gemini.apiKey = 'test-key';
    const requests = scriptGemini([
      json(geminiReply([{ functionCall: { name: 'search_products', args: { query: 'millet' } }, thoughtSignature: 'sig-main' }])),
      json({ error: { status: 'UNAVAILABLE' } }, 503),
      json(geminiReply([{ text: 'No millet right now.' }]))
    ]);

    const res = await ask('Any millet?');
    assert.equal(res.status, 200);
    assert.equal(res.body.reply, 'No millet right now.');
    assert.deepEqual(
      requests.map((r) => r.model),
      ['gemini-test-main', 'gemini-test-main', 'gemini-test-backup']
    );
    // The backup model must not receive the main model's tool turn or its thought signature.
    assert.equal(requests[2].body.contents.length, 1);
  });

  it('asks the backup model in parallel when the main one is slow, and cancels the loser', async () => {
    config.gemini.apiKey = 'test-key';
    timings.hedgeAfterMs = 50;
    let mainSignal;
    const hangUntilAborted = (signal) =>
      new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
    mock.method(globalThis, 'fetch', async (url, init) => {
      if (url.includes('gemini-test-main')) {
        mainSignal = init.signal;
        return hangUntilAborted(init.signal);
      }
      return json(geminiReply([{ text: 'Honey is 4 000 CFA per litre.' }]));
    });

    const started = Date.now();
    const res = await ask('How much is honey?');
    assert.equal(res.status, 200);
    assert.equal(res.body.reply, 'Honey is 4 000 CFA per litre.');
    assert.ok(Date.now() - started < 2000, 'answered by the backup without waiting for the main model');
    assert.equal(mainSignal.aborted, true);
  });

  it('stops at once when Google rejects the API key', async () => {
    config.gemini.apiKey = 'bad-key';
    const requests = scriptGemini([
      json({ error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT' } }, 400)
    ]);

    const res = await ask('Hi');
    assert.equal(res.status, 503);
    assert.equal(requests.length, 1);
  });

  it('surfaces rate limits from Gemini clearly once every model is out of quota', async () => {
    config.gemini.apiKey = 'test-key';
    const requests = scriptGemini([json('quota', 429), json('quota', 429)]);
    const res = await ask('Hi');
    assert.equal(res.status, 429);
    assert.equal(requests.length, 2);
  });
});

describe('photo messages and assistant fallback', () => {
  const ask = (content) => api().post('/api/assistant/chat').send({ messages: [{ role: 'user', content }] });

  it('sends photo messages and rejects empty ones', async () => {
    const seller = await makeUser({ role: 'seller' });
    const buyer = await makeUser();
    const start = await api().post('/api/conversations').set(buyer.auth).send({ userId: seller.user.id });
    const id = start.body.conversation.id;
    assert.equal(start.body.conversation.otherUser.online, false);

    const empty = await api().post(`/api/conversations/${id}/messages`).set(buyer.auth).send({ body: '   ' });
    assert.equal(empty.status, 400);

    const photo = await api()
      .post(`/api/conversations/${id}/messages`)
      .set(buyer.auth)
      .field('body', '')
      .attach('image', tinyPng, { filename: 'crate.png', contentType: 'image/png' });
    assert.equal(photo.status, 201);
    assert.match(photo.body.message.imageUrl, /^\/uploads\/messages\/.+\.png$/);

    const list = await api().get('/api/conversations').set(buyer.auth);
    const mine = list.body.items.find((c) => c.id === id);
    assert.equal(mine.lastMessageText, '📷 Photo');
    assert.equal(mine.lastMessageRead, false);

    await api().post(`/api/conversations/${id}/read`).set(seller.auth);
    const after = await api().get('/api/conversations').set(buyer.auth);
    assert.equal(after.body.items.find((c) => c.id === id).lastMessageRead, true);
  });

  it('answers product questions from the catalog when the AI is unavailable', async () => {
    const seller = await makeUser({ role: 'seller' });
    await makeListing(seller, { name: 'Acacia honey', category: 'processed', price: 3500, unit: 'litre' });
    await makeListing(seller, { name: 'Forest honey', category: 'processed', price: 9000, unit: 'litre' });

    const res = await ask('Avez-vous du miel à moins de 5000 CFA ?');
    assert.equal(res.status, 200);
    assert.equal(res.body.degraded, true);
    assert.deepEqual(
      res.body.products.map((p) => p.name),
      ['Acacia honey']
    );

    const nothing = await ask('Tell me a joke');
    assert.equal(nothing.status, 503);
  });
});
