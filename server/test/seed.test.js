import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { config } from '../src/config.js';
import { Order, Product, Review, User } from '../src/models/index.js';
import { seedDemoData } from '../src/seed/demo.js';
import { api, makeUser } from './helpers.js';

describe('demo data', () => {
  it('seeds once, keeps testers’ changes on restart, and serves its photos', async () => {
    const outsider = await makeUser({ name: 'Real Customer' });

    const first = await seedDemoData({ password: 'a-long-demo-password' });
    assert.equal(first.listings, 146);
    const photos = (await Product.findAll()).map((product) => product.imageUrl.replace('/seed-images/', ''));
    assert.deepEqual(photos.filter((file) => !fs.existsSync(path.join(config.seedImageDir, file))), []);
    assert.equal(first.addedHistory, true);
    const orders = await Order.count();
    const reviews = await Review.count();

    const tomatoes = await Product.findOne({ where: { name: 'Vine tomatoes' } });
    assert.equal(tomatoes.imageUrl, '/seed-images/tomatoes.webp');
    const login = await api().post('/api/auth/login').send({ email: 'amina@demo.test', password: 'a-long-demo-password' });
    assert.equal(login.status, 200);

    // A tester changes a demo listing; a restart (create-only mode) must keep it and add nothing twice.
    await tomatoes.update({ price: 999 });
    const restart = await seedDemoData({ password: 'a-long-demo-password' });
    assert.equal(restart.newListings, 0);
    assert.equal(restart.addedHistory, false);
    assert.equal((await Product.findByPk(tomatoes.id)).price, 999);
    assert.equal(await Order.count(), orders);
    assert.equal(await Review.count(), reviews);

    // A local refresh brings demo listings back to their demo values.
    await seedDemoData({ password: 'a-long-demo-password', refresh: true });
    assert.equal((await Product.findByPk(tomatoes.id)).price, 600);

    // People's own accounts are never touched.
    assert.equal((await User.findByPk(outsider.user.id)).name, 'Real Customer');

    const photo = await api().get('/seed-images/tomatoes.webp');
    assert.equal(photo.status, 200);
    assert.match(photo.headers['content-type'], /image\/webp/);
  });
});
