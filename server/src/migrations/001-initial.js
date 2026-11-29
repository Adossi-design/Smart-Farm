import { DataTypes } from 'sequelize';

const id = { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false };
const timestamps = {
  createdAt: { type: DataTypes.DATE, allowNull: false },
  updatedAt: { type: DataTypes.DATE, allowNull: false }
};
const fk = (table, { allowNull = false, onDelete = 'CASCADE' } = {}) => ({
  type: DataTypes.INTEGER,
  allowNull,
  references: { model: table, key: 'id' },
  onDelete
});

export async function up(qi) {
  await qi.createTable('users', {
    id,
    name: { type: DataTypes.STRING(80), allowNull: false },
    email: { type: DataTypes.STRING(160), allowNull: false, unique: true },
    passwordHash: { type: DataTypes.STRING, allowNull: false },
    role: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'buyer' },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'active' },
    phone: { type: DataTypes.STRING(30) },
    location: { type: DataTypes.STRING(80) },
    bio: { type: DataTypes.STRING(500) },
    avatarUrl: { type: DataTypes.STRING },
    ratingAvg: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0 },
    ratingCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    ...timestamps
  });

  await qi.createTable('products', {
    id,
    sellerId: fk('users'),
    name: { type: DataTypes.STRING(120), allowNull: false },
    description: { type: DataTypes.TEXT },
    category: { type: DataTypes.STRING(32), allowNull: false },
    price: { type: DataTypes.INTEGER, allowNull: false },
    unit: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'kg' },
    stock: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    location: { type: DataTypes.STRING(80) },
    imageUrl: { type: DataTypes.STRING },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'active' },
    ...timestamps
  });
  await qi.addIndex('products', ['status', 'category']);
  await qi.addIndex('products', ['sellerId']);

  await qi.createTable('orders', {
    id,
    buyerId: fk('users', { onDelete: 'RESTRICT' }),
    sellerId: fk('users', { onDelete: 'RESTRICT' }),
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'pending' },
    total: { type: DataTypes.INTEGER, allowNull: false },
    paymentMethod: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'cash_on_delivery' },
    deliveryAddress: { type: DataTypes.STRING(300), allowNull: false },
    contactPhone: { type: DataTypes.STRING(30), allowNull: false },
    note: { type: DataTypes.STRING(500) },
    cancelledBy: { type: DataTypes.STRING(16) },
    ...timestamps
  });
  await qi.addIndex('orders', ['buyerId']);
  await qi.addIndex('orders', ['sellerId', 'status']);

  await qi.createTable('order_items', {
    id,
    orderId: fk('orders'),
    productId: fk('products', { onDelete: 'RESTRICT' }),
    productName: { type: DataTypes.STRING(120), allowNull: false },
    unitPrice: { type: DataTypes.INTEGER, allowNull: false },
    unit: { type: DataTypes.STRING(16), allowNull: false },
    quantity: { type: DataTypes.INTEGER, allowNull: false },
    lineTotal: { type: DataTypes.INTEGER, allowNull: false }
  });
  await qi.addIndex('order_items', ['orderId']);
  await qi.addIndex('order_items', ['productId']);

  await qi.createTable('reviews', {
    id,
    orderId: { ...fk('orders'), unique: true },
    buyerId: fk('users'),
    sellerId: fk('users'),
    rating: { type: DataTypes.INTEGER, allowNull: false },
    comment: { type: DataTypes.STRING(1000) },
    ...timestamps
  });
  await qi.addIndex('reviews', ['sellerId']);

  await qi.createTable('conversations', {
    id,
    userAId: fk('users'),
    userBId: fk('users'),
    lastMessageText: { type: DataTypes.STRING(200) },
    lastMessageSenderId: { type: DataTypes.INTEGER },
    lastMessageAt: { type: DataTypes.DATE },
    ...timestamps
  });
  await qi.addIndex('conversations', ['userAId', 'userBId'], { unique: true });
  await qi.addIndex('conversations', ['userBId']);

  await qi.createTable('messages', {
    id,
    conversationId: fk('conversations'),
    senderId: fk('users'),
    body: { type: DataTypes.TEXT, allowNull: false },
    productId: fk('products', { allowNull: true, onDelete: 'SET NULL' }),
    readAt: { type: DataTypes.DATE },
    createdAt: { type: DataTypes.DATE, allowNull: false }
  });
  await qi.addIndex('messages', ['conversationId', 'id']);

  await qi.createTable('reports', {
    id,
    reporterId: fk('users'),
    targetType: { type: DataTypes.STRING(16), allowNull: false },
    targetId: { type: DataTypes.INTEGER, allowNull: false },
    reason: { type: DataTypes.STRING(32), allowNull: false },
    details: { type: DataTypes.STRING(1000) },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'open' },
    adminNote: { type: DataTypes.STRING(1000) },
    resolvedById: fk('users', { allowNull: true, onDelete: 'SET NULL' }),
    ...timestamps
  });
  await qi.addIndex('reports', ['status']);
}

export async function down(qi) {
  for (const table of ['reports', 'messages', 'conversations', 'reviews', 'order_items', 'orders', 'products', 'users']) {
    await qi.dropTable(table);
  }
}
