import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { io as connect } from 'socket.io-client';
import { attachRealtime } from '../src/services/realtime.js';
import { api, app, makeUser } from './helpers.js';

let server;
let url;
const sockets = [];

before(async () => {
  server = http.createServer(app);
  attachRealtime(server);
  await new Promise((resolve) => server.listen(0, resolve));
  url = `http://localhost:${server.address().port}`;
});

after(async () => {
  for (const socket of sockets) socket.disconnect();
  await new Promise((resolve) => server.close(resolve));
});

const tokenOf = (user) => user.auth.Authorization.slice('Bearer '.length);

function open(token) {
  const socket = connect(url, { auth: { token }, transports: ['websocket'], reconnection: false, forceNew: true });
  sockets.push(socket);
  return socket;
}

const connected = (socket) =>
  new Promise((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
  });

const nextEvent = (socket, event, timeout = 3000) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ${event} event`)), timeout);
    socket.once(event, (payload) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });

describe('real-time connections', () => {
  it('refuses sockets without a valid token', async () => {
    await assert.rejects(connected(open('not-a-token')), /session has expired|sign in/i);
    await assert.rejects(connected(open(undefined)), /sign in/i);
  });

  it('relays typing and presence only between conversation partners', async () => {
    const buyer = await makeUser();
    const seller = await makeUser({ role: 'seller' });
    const stranger = await makeUser();
    const conversation = (await api().post('/api/conversations').set(buyer.auth).send({ userId: seller.user.id })).body
      .conversation;

    const sellerSocket = open(tokenOf(seller));
    await connected(sellerSocket);
    const strangerSocket = open(tokenOf(stranger));
    await connected(strangerSocket);

    // The seller hears the buyer come online.
    const presence = nextEvent(sellerSocket, 'presence');
    const buyerSocket = open(tokenOf(buyer));
    await connected(buyerSocket);
    assert.deepEqual(await presence, { userId: buyer.user.id, online: true, lastSeenAt: null });

    const listed = await api().get('/api/conversations').set(seller.auth);
    assert.equal(listed.body.items[0].otherUser.online, true);

    // Typing reaches the partner, not a stranger, and strangers can't fake it.
    const typing = nextEvent(sellerSocket, 'typing');
    const strangerHears = nextEvent(strangerSocket, 'typing', 500).then(
      () => 'heard',
      () => 'silent'
    );
    buyerSocket.emit('typing', { conversationId: conversation.id, isTyping: true });
    assert.deepEqual(await typing, { conversationId: conversation.id, userId: buyer.user.id, isTyping: true });
    assert.equal(await strangerHears, 'silent');

    const spoofed = nextEvent(sellerSocket, 'typing', 500).then(
      () => 'heard',
      () => 'silent'
    );
    strangerSocket.emit('typing', { conversationId: conversation.id, isTyping: true });
    assert.equal(await spoofed, 'silent');

    // Going offline is announced with a last-seen time.
    const offline = nextEvent(sellerSocket, 'presence');
    buyerSocket.disconnect();
    const gone = await offline;
    assert.equal(gone.online, false);
    assert.ok(gone.lastSeenAt);
  });
});
