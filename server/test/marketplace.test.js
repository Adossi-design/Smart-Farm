import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Product } from '../src/models/index.js';
import { api, makeListing, makeUser, orderBody } from './helpers.js';

describe('listings', () => {
  it('lets sellers manage their own listings only', async () => {
    const seller = await makeUser({ role: 'seller', location: 'Abéché' });
    const other = await makeUser({ role: 'seller' });
    const buyer = await makeUser();

    const product = await makeListing(seller, { name: 'Dates' });
    assert.equal(product.location, 'Abéché');

    const asBuyer = await api().post('/api/products').set(buyer.auth).send({ name: 'x', category: 'fruits', price: 1, unit: 'kg', stock: 1 });
    assert.equal(asBuyer.status, 403);

    const hijack = await api().patch(`/api/products/${product.id}`).set(other.auth).send({ price: 1 });
    assert.equal(hijack.status, 403);

    const edit = await api().patch(`/api/products/${product.id}`).set(seller.auth).send({ price: 750, status: 'archived' });
    assert.equal(edit.status, 200);
    assert.equal(edit.body.product.price, 750);

    const publicView = await api().get(`/api/products/${product.id}`);
    assert.equal(publicView.status, 404);
    const ownerView = await api().get(`/api/products/${product.id}`).set(seller.auth);
    assert.equal(ownerView.status, 200);
  });

  it('rejects invalid listing data', async () => {
    const seller = await makeUser({ role: 'seller' });
    const res = await api()
      .post('/api/products')
      .set(seller.auth)
      .send({ name: 'Bad', category: 'spaceships', price: -3, unit: 'kg', stock: 1 });
    assert.equal(res.status, 400);
  });

  it('searches, filters and hides sellers\' private details', async () => {
    const seller = await makeUser({ role: 'seller', phone: '+235 11 11 11 11' });
    await makeListing(seller, { name: 'Baobab powder', category: 'processed', price: 2000 });
    await makeListing(seller, { name: 'Baobab leaves', category: 'vegetables', price: 300 });

    const res = await api().get('/api/products').query({ q: 'baobab', sort: 'price_asc' });
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.items.map((p) => p.name),
      ['Baobab leaves', 'Baobab powder']
    );
    assert.equal(res.body.items[0].seller.phone, undefined);
    assert.equal(res.body.items[0].seller.email, undefined);

    const filtered = await api().get('/api/products').query({ q: 'baobab', category: 'processed' });
    assert.equal(filtered.body.total, 1);
  });

  it('hides listings from suspended sellers', async () => {
    const seller = await makeUser({ role: 'seller', status: 'suspended' });
    await Product.create({ sellerId: seller.user.id, name: 'Hidden hibiscus', category: 'other', price: 10, unit: 'kg', stock: 5 });
    const res = await api().get('/api/products').query({ q: 'hibiscus' });
    assert.equal(res.body.total, 0);
  });
});

describe('orders', () => {
  it('uses server prices, splits by seller and decrements stock', async () => {
    const sellerA = await makeUser({ role: 'seller' });
    const sellerB = await makeUser({ role: 'seller' });
    const buyer = await makeUser();
    const tomatoes = await makeListing(sellerA, { price: 500, stock: 10 });
    const onions = await makeListing(sellerB, { name: 'Onions', price: 300, stock: 5 });

    const res = await api()
      .post('/api/orders')
      .set(buyer.auth)
      .send({
        ...orderBody([
          { productId: tomatoes.id, quantity: 2, price: 1 },
          { productId: onions.id, quantity: 5 },
          { productId: tomatoes.id, quantity: 1 }
        ]),
        total: 1
      });
    assert.equal(res.status, 201);
    assert.equal(res.body.orders.length, 2);
    const orderA = res.body.orders.find((o) => o.sellerId === sellerA.user.id);
    assert.equal(orderA.total, 1500);
    assert.equal(orderA.items[0].quantity, 3);
    assert.equal(orderA.paymentMethod, 'cash_on_delivery');

    assert.equal((await Product.findByPk(tomatoes.id)).stock, 7);
    assert.equal((await Product.findByPk(onions.id)).stock, 0);
  });

  it('refuses to oversell and rolls back the whole order', async () => {
    const seller = await makeUser({ role: 'seller' });
    const buyer = await makeUser();
    const plenty = await makeListing(seller, { name: 'Plenty', stock: 100 });
    const scarce = await makeListing(seller, { name: 'Scarce', stock: 2 });

    const res = await api()
      .post('/api/orders')
      .set(buyer.auth)
      .send(orderBody([{ productId: plenty.id, quantity: 5 }, { productId: scarce.id, quantity: 3 }]));
    assert.equal(res.status, 409);
    assert.match(res.body.message, /Only 2 kg of "Scarce"/);
    assert.equal((await Product.findByPk(plenty.id)).stock, 100);
  });

  it('blocks ordering your own listing or unavailable listings', async () => {
    const seller = await makeUser({ role: 'seller' });
    const own = await makeListing(seller);
    const res = await api().post('/api/orders').set(seller.auth).send(orderBody([{ productId: own.id, quantity: 1 }]));
    assert.equal(res.status, 400);

    const buyer = await makeUser();
    await Product.update({ status: 'archived' }, { where: { id: own.id } });
    const archived = await api().post('/api/orders').set(buyer.auth).send(orderBody([{ productId: own.id, quantity: 1 }]));
    assert.equal(archived.status, 409);
  });

  it('enforces who may change order status, restocks on cancel, and gates reviews', async () => {
    const seller = await makeUser({ role: 'seller' });
    const buyer = await makeUser();
    const stranger = await makeUser();
    const listing = await makeListing(seller, { stock: 10 });

    const placed = await api().post('/api/orders').set(buyer.auth).send(orderBody([{ productId: listing.id, quantity: 4 }]));
    const orderId = placed.body.orders[0].id;

    const peek = await api().get(`/api/orders/${orderId}`).set(stranger.auth);
    assert.equal(peek.status, 404);

    const buyerConfirms = await api().patch(`/api/orders/${orderId}/status`).set(buyer.auth).send({ status: 'confirmed' });
    assert.equal(buyerConfirms.status, 409);

    const earlyReview = await api().post(`/api/orders/${orderId}/review`).set(buyer.auth).send({ rating: 5 });
    assert.equal(earlyReview.status, 409);

    for (const status of ['confirmed', 'ready', 'delivered']) {
      const step = await api().patch(`/api/orders/${orderId}/status`).set(seller.auth).send({ status });
      assert.equal(step.status, 200, `seller should move order to ${status}`);
    }

    const lateCancel = await api().patch(`/api/orders/${orderId}/status`).set(buyer.auth).send({ status: 'cancelled' });
    assert.equal(lateCancel.status, 409);

    const review = await api().post(`/api/orders/${orderId}/review`).set(buyer.auth).send({ rating: 4, comment: 'Good' });
    assert.equal(review.status, 201);
    const again = await api().post(`/api/orders/${orderId}/review`).set(buyer.auth).send({ rating: 1 });
    assert.equal(again.status, 409);

    const profile = await api().get(`/api/users/${seller.user.id}`);
    assert.equal(profile.body.user.ratingAvg, 4);
    assert.equal(profile.body.user.ratingCount, 1);

    const second = await api().post('/api/orders').set(buyer.auth).send(orderBody([{ productId: listing.id, quantity: 3 }]));
    assert.equal((await Product.findByPk(listing.id)).stock, 3);
    const cancel = await api().patch(`/api/orders/${second.body.orders[0].id}/status`).set(buyer.auth).send({ status: 'cancelled' });
    assert.equal(cancel.status, 200);
    assert.equal(cancel.body.order.cancelledBy, 'buyer');
    assert.equal((await Product.findByPk(listing.id)).stock, 6);
  });

  it('archives instead of deleting listings that have orders', async () => {
    const seller = await makeUser({ role: 'seller' });
    const buyer = await makeUser();
    const sold = await makeListing(seller);
    const unsold = await makeListing(seller, { name: 'Unsold' });
    await api().post('/api/orders').set(buyer.auth).send(orderBody([{ productId: sold.id, quantity: 1 }]));

    const delSold = await api().delete(`/api/products/${sold.id}`).set(seller.auth);
    assert.equal(delSold.body.archived, true);
    const delUnsold = await api().delete(`/api/products/${unsold.id}`).set(seller.auth);
    assert.equal(delUnsold.body.deleted, true);
  });
});

describe('storefront and dashboard data', () => {
  it('records when each order status was reached and filters orders by counterpart', async () => {
    const seller = await makeUser({ role: 'seller' });
    const buyer = await makeUser();
    const other = await makeUser();
    const listing = await makeListing(seller, { stock: 50 });

    const mine = await api().post('/api/orders').set(buyer.auth).send(orderBody([{ productId: listing.id, quantity: 1 }]));
    await api().post('/api/orders').set(other.auth).send(orderBody([{ productId: listing.id, quantity: 1 }]));
    const orderId = mine.body.orders[0].id;

    const confirmed = await api().patch(`/api/orders/${orderId}/status`).set(seller.auth).send({ status: 'confirmed' });
    assert.ok(confirmed.body.order.confirmedAt);
    assert.equal(confirmed.body.order.deliveredAt, null);

    const between = await api().get('/api/orders').query({ with: buyer.user.id }).set(seller.auth);
    assert.deepEqual(
      between.body.items.map((o) => o.id),
      [orderId]
    );
    const fromBuyerSide = await api().get('/api/orders').query({ with: seller.user.id }).set(buyer.auth);
    assert.equal(fromBuyerSide.body.total, 1);
  });

  it('lists featured sellers with previews, without private details', async () => {
    const withListing = await makeUser({ role: 'seller', name: 'Visible Seller', phone: '+235 1' });
    await makeListing(withListing, { name: 'Sorrel' });
    const empty = await makeUser({ role: 'seller', name: 'Empty Seller' });

    const res = await api().get('/api/users').query({ limit: 24 });
    assert.equal(res.status, 200);
    const names = res.body.items.map((s) => s.name);
    assert.ok(names.includes('Visible Seller'));
    assert.ok(!names.includes(empty.user.name));
    const visible = res.body.items.find((s) => s.name === 'Visible Seller');
    assert.equal(visible.activeListings, 1);
    assert.ok(Array.isArray(visible.previews));
    assert.equal(visible.email, undefined);
    assert.equal(visible.phone, undefined);
  });

  it('sorts by seller rating and hides sold-out listings on request', async () => {
    const great = await makeUser({ role: 'seller', ratingAvg: 4.9, ratingCount: 10 });
    const fine = await makeUser({ role: 'seller', ratingAvg: 3.1, ratingCount: 4 });
    await makeListing(fine, { name: 'Moringa leaves' });
    await makeListing(great, { name: 'Moringa powder' });
    await makeListing(great, { name: 'Moringa seeds', stock: 0 });

    const sorted = await api().get('/api/products').query({ q: 'moringa', sort: 'top_rated', inStock: 'true' });
    assert.deepEqual(
      sorted.body.items.map((p) => p.name),
      ['Moringa powder', 'Moringa leaves']
    );
  });

  it('breaks reviews down by rating and charts delivered sales', async () => {
    const seller = await makeUser({ role: 'seller' });
    const listing = await makeListing(seller, { stock: 100 });
    for (const rating of [5, 5, 3]) {
      const buyer = await makeUser();
      const placed = await api().post('/api/orders').set(buyer.auth).send(orderBody([{ productId: listing.id, quantity: 2 }]));
      const id = placed.body.orders[0].id;
      for (const status of ['confirmed', 'ready', 'delivered']) {
        await api().patch(`/api/orders/${id}/status`).set(seller.auth).send({ status });
      }
      await api().post(`/api/orders/${id}/review`).set(buyer.auth).send({ rating });
    }

    const reviews = await api().get(`/api/users/${seller.user.id}/reviews`);
    assert.deepEqual(reviews.body.breakdown, { 1: 0, 2: 0, 3: 1, 4: 0, 5: 2 });

    const profile = await api().get(`/api/users/${seller.user.id}`);
    assert.equal(profile.body.user.deliveredOrders, 3);

    const stats = await api().get('/api/me/seller-stats').set(seller.auth);
    assert.equal(stats.body.series.length, 30);
    assert.equal(stats.body.series.at(-1).orders, 3);
    assert.equal(stats.body.series.at(-1).revenue, 3 * 2 * 500);
    assert.equal(stats.body.deliveredRevenue, 3000);
  });
});
