import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { api, makeUser } from './helpers.js';

describe('auth', () => {
  it('registers a buyer and signs in', async () => {
    const register = await api()
      .post('/api/auth/register')
      .send({ name: 'Achta', email: 'Achta@Example.com', password: 'password123' });
    assert.equal(register.status, 201);
    assert.equal(register.body.user.role, 'buyer');
    assert.equal(register.body.user.email, 'achta@example.com');
    assert.equal(register.body.user.passwordHash, undefined);
    assert.ok(register.body.token);

    const login = await api().post('/api/auth/login').send({ email: 'achta@example.com', password: 'password123' });
    assert.equal(login.status, 200);

    const me = await api().get('/api/auth/me').set('Authorization', `Bearer ${login.body.token}`);
    assert.equal(me.body.user.name, 'Achta');
  });

  it('refuses to let anyone register as an admin', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Mallory', email: 'mallory@example.com', password: 'password123', role: 'admin' });
    assert.equal(res.status, 400);
  });

  it('rejects duplicate emails, bad passwords and short passwords', async () => {
    await api().post('/api/auth/register').send({ name: 'Dup', email: 'dup@example.com', password: 'password123' });
    const dup = await api().post('/api/auth/register').send({ name: 'Dup', email: 'dup@example.com', password: 'password123' });
    assert.equal(dup.status, 409);

    const wrong = await api().post('/api/auth/login').send({ email: 'dup@example.com', password: 'nope-nope' });
    assert.equal(wrong.status, 401);
    const unknown = await api().post('/api/auth/login').send({ email: 'ghost@example.com', password: 'nope-nope' });
    assert.equal(unknown.status, 401);
    assert.equal(wrong.body.message, unknown.body.message);

    const short = await api().post('/api/auth/register').send({ name: 'Short', email: 's@example.com', password: '123' });
    assert.equal(short.status, 400);
  });

  it('blocks suspended accounts and bad tokens', async () => {
    const { user, auth } = await makeUser({ status: 'suspended' });
    const login = await api().post('/api/auth/login').send({ email: user.email, password: 'password123' });
    assert.equal(login.status, 403);
    const me = await api().get('/api/auth/me').set(auth);
    assert.equal(me.status, 403);

    const forged = await api().get('/api/auth/me').set('Authorization', 'Bearer not-a-token');
    assert.equal(forged.status, 401);
  });

  it('updates profile and password', async () => {
    const { auth } = await makeUser();
    const profile = await api().patch('/api/me').set(auth).send({ location: 'Sarh', bio: 'Hello', role: 'admin' });
    assert.equal(profile.status, 200);
    assert.equal(profile.body.user.location, 'Sarh');
    assert.equal(profile.body.user.role, 'buyer');

    const badPw = await api().put('/api/me/password').set(auth).send({ currentPassword: 'wrong', newPassword: 'newpassword1' });
    assert.equal(badPw.status, 400);
    const pw = await api().put('/api/me/password').set(auth).send({ currentPassword: 'password123', newPassword: 'newpassword1' });
    assert.equal(pw.status, 200);
  });

  it('rejects avatar uploads that are not real images', async () => {
    const { auth } = await makeUser();
    const res = await api()
      .put('/api/me/avatar')
      .set(auth)
      .attach('image', Buffer.from('<script>alert(1)</script>'), { filename: 'evil.png', contentType: 'image/png' });
    assert.equal(res.status, 400);
  });
});
