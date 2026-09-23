// Demo sellers, listings (with photos), order history, reviews and chats.
// Used by `npm run seed` locally, and at server start when SEED_DEMO_DATA=true (e.g. a test deployment).
// Demo photos ship with the code (server/seed-data/images, served at /seed-images), so they survive restarts.
// Accounts that people create themselves are never touched.
import bcrypt from 'bcryptjs';
import { col, fn } from 'sequelize';
import { Conversation, Message, Order, OrderItem, Product, Review, User } from '../models/index.js';

const accounts = {
  admin: { name: 'Market Admin', email: 'admin@demo.test', role: 'admin', location: "N'Djamena" },
  amina: {
    name: 'Amina Hassan',
    email: 'amina@demo.test',
    role: 'seller',
    phone: '+235 66 00 11 22',
    location: "N'Djamena",
    bio: 'Family vegetable farm on the banks of the Chari. Everything is picked the morning it is sold.'
  },
  moussa: {
    name: 'Moussa Djibrine',
    email: 'moussa@demo.test',
    role: 'seller',
    phone: '+235 66 33 44 55',
    location: 'Moundou',
    bio: 'Grains, groundnuts and shea from our cooperative in Logone Occidental. Bulk orders welcome.'
  },
  fatime: {
    name: 'Fatimé Abakar',
    email: 'fatime@demo.test',
    role: 'seller',
    phone: '+235 66 77 88 99',
    location: 'Bol',
    bio: 'Fresh and smoked fish from Lake Chad, plus milk and eggs from our family herd.'
  },
  oumar: {
    name: 'Oumar Abdelkerim',
    email: 'oumar@demo.test',
    role: 'seller',
    phone: '+235 65 12 12 12',
    location: 'Abéché',
    bio: 'Livestock breeder in Ouaddaï for three generations. Healthy, vaccinated animals and fresh beef.'
  },
  achta: {
    name: 'Achta Brahim',
    email: 'achta@demo.test',
    role: 'seller',
    phone: '+235 63 45 67 89',
    location: 'Ati',
    bio: "Women's cooperative from Batha: karkanji, dates, baobab and wild honey, dried and packed by hand."
  },
  kaltouma: { name: 'Kaltouma Idriss', email: 'buyer@demo.test', role: 'buyer', phone: '+235 60 12 34 56', location: "N'Djamena" },
  mahamat: { name: 'Mahamat Saleh', email: 'mahamat@demo.test', role: 'buyer', phone: '+235 60 98 76 54', location: 'Moundou' },
  zenaba: { name: 'Zenaba Ali', email: 'zenaba@demo.test', role: 'buyer', phone: '+235 60 55 44 33', location: 'Abéché' }
};

export const DEMO_EMAILS = Object.values(accounts).map((account) => account.email);

// [seller, name, category, price (CFA), unit, stock, image, description]
const listings = [
  ['amina', 'Vine tomatoes', 'vegetables', 600, 'kg', 120, 'tomatoes', 'Firm, deep-red tomatoes picked on the vine this morning. Perfect for sauces and salads.'],
  ['amina', 'Red onions', 'vegetables', 450, 'kg', 200, 'red-onions', 'Dry-cured red onions with a mild, sweet bite. They keep for weeks in a cool, dry place.'],
  ['amina', 'Fresh okra', 'vegetables', 700, 'kg', 40, 'okra', 'Tender young okra pods, ideal for gombo sauce. Harvested every two days.'],
  ['amina', 'Hot chili peppers', 'spices-herbs', 1500, 'kg', 25, 'chili-peppers', 'Small, fiery red chilies. Sold fresh — ask about dried chilies for storage.'],
  ['amina', 'Green beans', 'vegetables', 900, 'kg', 60, 'green-beans', 'Crisp, stringless green beans, picked young.'],
  ['amina', 'Mangoes', 'fruits', 250, 'piece', 300, 'mangoes', 'Sweet Amélie mangoes, in season now. Discount on 50 or more.'],
  ['amina', 'Watermelons', 'fruits', 1500, 'piece', 4, 'watermelons', 'Large, sweet watermelons, 6–8 kg each. Last few of the season.'],
  ['moussa', 'Pearl millet', 'grains', 18000, 'bag', 30, 'pearl-millet', "50 kg bags of cleaned pearl millet from this season's harvest."],
  ['moussa', 'Shelled groundnuts', 'legumes', 900, 'kg', 150, 'groundnuts', 'Hand-shelled groundnuts, great for roasting, paste or oil.'],
  ['moussa', 'White sesame seeds', 'seeds', 1200, 'kg', 80, 'sesame', 'Cleaned white sesame, ready for cooking, pressing or planting.'],
  ['moussa', 'Millet flour', 'processed', 700, 'kg', 60, 'millet-flour', 'Stone-ground millet flour for boule and porridge.'],
  ['moussa', 'Cassava roots', 'tubers', 350, 'kg', 0, 'cassava', 'Fresh cassava roots. Back in stock next week.'],
  ['moussa', 'Shea butter', 'processed', 3000, 'kg', 20, 'shea-butter', "Unrefined shea butter, hand-made by our cooperative's women."],
  ['fatime', 'Fresh capitaine (Nile perch)', 'fish', 3500, 'kg', 35, 'fresh-fish', 'Caught on Lake Chad this morning and kept on ice.'],
  ['fatime', 'Smoked fish', 'fish', 2500, 'kg', 50, 'smoked-fish', 'Traditionally smoked over wood. Keeps for weeks without a fridge.'],
  ['fatime', 'Fresh cow milk', 'dairy-eggs', 600, 'litre', 40, 'milk', 'Collected every morning. Please bring your own container.'],
  ['fatime', 'Farm eggs', 'dairy-eggs', 1800, 'dozen', 25, 'eggs', 'Free-range eggs from hens raised on grain and greens.'],
  ['oumar', 'Sahel goats', 'livestock', 45000, 'piece', 12, 'goat', 'Healthy, vaccinated Sahel goats, 1–2 years old. Delivery around Abéché.'],
  ['oumar', 'Fresh beef', 'meat', 3200, 'kg', 80, 'beef', 'Fresh beef from grass-fed zebu, cut to order.'],
  ['achta', 'Dried hibiscus (karkanji)', 'spices-herbs', 2000, 'kg', 45, 'hibiscus', 'Deep-red dried hibiscus calyces for karkanji juice and tea.'],
  ['achta', 'Dates', 'fruits', 2500, 'kg', 70, 'dates', 'Soft, sweet dates from the oases of the north.'],
  ['achta', 'Baobab fruit', 'fruits', 500, 'piece', 90, 'baobab', 'Whole baobab pods. The pulp makes a tangy, vitamin-rich drink.'],
  ['achta', 'Wild honey', 'processed', 4000, 'litre', 12, 'honey', 'Raw wild honey from the acacia bush, filtered but never heated.']
];

// Past delivered orders per seller: [buyer, days ago, [[listing index, quantity]...], rating, comment]
const history = {
  amina: [
    ['kaltouma', 38, [[0, 5], [1, 3]], 5, 'Beautiful tomatoes, delivered on time.'],
    ['mahamat', 33, [[5, 20]], 5, 'Sweetest mangoes I have had this year.'],
    ['zenaba', 27, [[2, 2]], 4, 'Good okra, one bag was a little small.'],
    ['kaltouma', 21, [[0, 10], [3, 1]], 5, 'Always fresh. Amina is very reliable.'],
    ['mahamat', 16, [[4, 3]], 5, null],
    ['zenaba', 11, [[1, 5], [0, 4]], 4, 'Good quality, delivery was one hour late.'],
    ['kaltouma', 7, [[6, 1]], 5, 'Huge watermelon!'],
    ['mahamat', 4, [[0, 8]], 5, 'Perfect for my restaurant.'],
    ['kaltouma', 2, [[5, 30]], 5, null]
  ],
  moussa: [
    ['mahamat', 36, [[7, 1]], 5, 'Clean millet, no stones. Will order again.'],
    ['kaltouma', 29, [[8, 4]], 4, null],
    ['zenaba', 22, [[9, 2]], 4, 'Good sesame, packaging could be better.'],
    ['mahamat', 14, [[7, 2], [10, 5]], 5, 'Fast delivery for a big order.'],
    ['kaltouma', 8, [[12, 1]], 4, 'Nice shea butter.'],
    ['zenaba', 3, [[8, 3]], 5, null]
  ],
  fatime: [
    ['kaltouma', 35, [[13, 2]], 5, 'Very fresh fish, still cold on arrival.'],
    ['mahamat', 30, [[14, 3]], 5, 'The smoked fish is excellent.'],
    ['zenaba', 24, [[16, 2]], 5, null],
    ['kaltouma', 18, [[15, 4], [16, 1]], 4, 'Good milk, please use better bottles.'],
    ['mahamat', 12, [[13, 3]], 5, 'Best capitaine in town.'],
    ['kaltouma', 6, [[14, 2]], 5, null],
    ['zenaba', 1, [[15, 3]], 4, 'Fresh and creamy.']
  ],
  oumar: [
    ['zenaba', 31, [[17, 1]], 4, 'Healthy goat, as described.'],
    ['mahamat', 19, [[18, 5]], 5, 'Tender beef, well cut.'],
    ['zenaba', 9, [[18, 3]], 4, null]
  ],
  achta: [
    ['kaltouma', 34, [[19, 2]], 5, 'Makes a wonderful karkanji.'],
    ['zenaba', 26, [[20, 3]], 5, 'Soft and sweet dates.'],
    ['mahamat', 17, [[21, 6]], 5, null],
    ['kaltouma', 10, [[22, 1]], 4, 'Great honey, a bit expensive.'],
    ['zenaba', 5, [[19, 1], [20, 2]], 5, 'Lovely cooperative, thank you!']
  ]
};

// Orders still in progress: [seller, buyer, hours ago, status, [[listing index, quantity]...], note]
const openOrders = [
  ['amina', 'kaltouma', 3, 'pending', [[0, 10], [2, 2]], 'Please deliver before noon on Saturday.'],
  ['amina', 'zenaba', 20, 'pending', [[5, 25]], null],
  ['amina', 'mahamat', 30, 'confirmed', [[1, 10]], null],
  ['fatime', 'kaltouma', 26, 'ready', [[13, 2], [16, 1]], 'Call me when you arrive at the gate.']
];

// Two conversations; the buyer has not yet seen the seller's photo in the first one.
// [buyer, seller, [[from, hours ago, text, { product: listing index, image: photo }]...]]
const chats = [
  [
    'kaltouma',
    'amina',
    [
      ['kaltouma', 26, 'Hello Amina! Are the vine tomatoes still available? I need about 10 kg for Saturday.', { product: 0 }],
      ['amina', 25.5, 'Yes, picked fresh this morning. I can deliver to your area on Saturday before noon.'],
      ['kaltouma', 25, "Perfect, I'll place the order now. Could you add 2 kg of okra too?"],
      ['amina', 4, "Of course. Here is today's harvest — I'll keep the best ones for you.", { image: 'tomatoes' }]
    ]
  ],
  [
    'mahamat',
    'moussa',
    [
      ['mahamat', 60, 'Good morning. Do you have pearl millet for a 10-bag order next month?', { product: 7 }],
      ['moussa', 58, 'Good morning! Yes, we can reserve 10 bags. Tell me the date and I will confirm the price.']
    ]
  ]
];

const HOUR = 3_600_000;
const ago = (hours) => new Date(Date.now() - hours * HOUR);
const seedImage = (slug) => `/seed-images/${slug}.webp`;

/**
 * Creates the demo data. With `refresh`, existing demo accounts and listings are also brought back to their
 * demo state and retired demo listings removed; without it, only missing data is added, so changes people make
 * while testing a deployment are kept.
 */
export async function seedDemoData({ password, refresh = false }) {
  const passwordHash = await bcrypt.hash(password, 12);

  const users = {};
  for (const [key, { email, ...profile }] of Object.entries(accounts)) {
    const [user, created] = await User.findOrCreate({ where: { email }, defaults: { ...profile, email, passwordHash } });
    if (!created && refresh) await user.update({ ...profile, status: 'active' });
    users[key] = user;
  }
  const demoSellerIds = Object.keys(accounts)
    .filter((key) => accounts[key].role === 'seller')
    .map((key) => users[key].id);

  const products = [];
  let newListings = 0;
  for (const [sellerKey, name, category, price, unit, stock, image, description] of listings) {
    const seller = users[sellerKey];
    const [product, created] = await Product.findOrCreate({
      where: { sellerId: seller.id, name },
      defaults: { category, price, unit, stock, description, location: seller.location, status: 'active', imageUrl: seedImage(image) }
    });
    if (created) newListings += 1;
    else if (refresh) await product.update({ category, price, unit, description, location: seller.location });
    if (!product.imageUrl) await product.update({ imageUrl: seedImage(image) });
    products.push(product);
  }

  if (refresh) {
    // Retire older demo listings that are no longer part of the catalog.
    const keep = new Set(products.map((p) => p.id));
    for (const old of await Product.findAll({ where: { sellerId: demoSellerIds } })) {
      if (keep.has(old.id)) continue;
      if (await OrderItem.count({ where: { productId: old.id } })) await old.update({ status: 'archived' });
      else await old.destroy();
    }
  }

  const hasHistory = (await Review.count({ where: { sellerId: demoSellerIds } })) > 0;
  if (!hasHistory) await addHistory(users, products, demoSellerIds);

  return { accounts: Object.keys(accounts).length, listings: products.length, newListings, addedHistory: !hasHistory };
}

async function createOrder(users, products, { sellerKey, buyerKey, lines, status, createdAt, note, timeline = {} }) {
  const items = lines.map(([index, quantity]) => {
    const p = products[index];
    return { productId: p.id, productName: p.name, unitPrice: p.price, unit: p.unit, quantity, lineTotal: p.price * quantity };
  });
  const order = await Order.create(
    {
      buyerId: users[buyerKey].id,
      sellerId: users[sellerKey].id,
      status,
      total: items.reduce((sum, item) => sum + item.lineTotal, 0),
      deliveryAddress: `${users[buyerKey].location}, near the central market`,
      contactPhone: users[buyerKey].phone,
      note,
      createdAt,
      updatedAt: timeline.deliveredAt || timeline.readyAt || timeline.confirmedAt || createdAt,
      ...timeline
    },
    { silent: true }
  );
  await OrderItem.bulkCreate(items.map((item) => ({ ...item, orderId: order.id })));
  return order;
}

async function addHistory(users, products, demoSellerIds) {
  for (const [sellerKey, entries] of Object.entries(history)) {
    for (const [buyerKey, daysAgo, lines, rating, comment] of entries) {
      const order = await createOrder(users, products, {
        sellerKey,
        buyerKey,
        lines,
        status: 'delivered',
        createdAt: ago(daysAgo * 24 + 30),
        timeline: { confirmedAt: ago(daysAgo * 24 + 28), readyAt: ago(daysAgo * 24 + 6), deliveredAt: ago(daysAgo * 24) }
      });
      await Review.create(
        {
          orderId: order.id,
          buyerId: users[buyerKey].id,
          sellerId: users[sellerKey].id,
          rating,
          comment,
          createdAt: ago(daysAgo * 24 - 5),
          updatedAt: ago(daysAgo * 24 - 5)
        },
        { silent: true }
      );
    }
  }

  for (const [sellerKey, buyerKey, hoursAgo, status, lines, note] of openOrders) {
    const timeline = {};
    if (['confirmed', 'ready'].includes(status)) timeline.confirmedAt = ago(hoursAgo - 2);
    if (status === 'ready') timeline.readyAt = ago(hoursAgo - 20);
    await createOrder(users, products, { sellerKey, buyerKey, lines, status, createdAt: ago(hoursAgo), note, timeline });
  }

  // Seller ratings follow from their reviews.
  for (const sellerId of demoSellerIds) {
    const stats = await Review.findOne({
      where: { sellerId },
      attributes: [
        [fn('AVG', col('rating')), 'avg'],
        [fn('COUNT', col('id')), 'count']
      ],
      raw: true
    });
    await User.update(
      { ratingAvg: Math.round(Number(stats.avg || 0) * 10) / 10, ratingCount: Number(stats.count) },
      { where: { id: sellerId } }
    );
  }

  for (const [buyerKey, sellerKey, messages] of chats) {
    const [userAId, userBId] = [users[buyerKey].id, users[sellerKey].id].sort((a, b) => a - b);
    const [conversation] = await Conversation.findOrCreate({ where: { userAId, userBId } });
    let last;
    for (const [index, [fromKey, hoursAgo, body, extra = {}]] of messages.entries()) {
      const unseenPhoto = index === messages.length - 1 && fromKey === sellerKey && extra.image;
      last = await Message.create({
        conversationId: conversation.id,
        senderId: users[fromKey].id,
        body,
        productId: extra.product !== undefined ? products[extra.product].id : null,
        imageUrl: extra.image ? seedImage(extra.image) : null,
        readAt: unseenPhoto ? null : ago(hoursAgo - 0.2),
        createdAt: ago(hoursAgo)
      });
    }
    await conversation.update({
      lastMessageText: last.body.slice(0, 200),
      lastMessageSenderId: last.senderId,
      lastMessageAt: last.createdAt
    });
  }
}
