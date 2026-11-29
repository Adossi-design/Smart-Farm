import { DataTypes } from 'sequelize';
import { sequelize } from '../db.js';
import {
  CATEGORIES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PRODUCT_STATUSES,
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TARGETS,
  ROLES,
  UNITS,
  USER_STATUSES
} from '../constants.js';

// Column definitions must stay in step with the migrations in src/migrations.

const oneOf = (values) => ({ isIn: [values] });

export const User = sequelize.define(
  'User',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING(80), allowNull: false },
    email: { type: DataTypes.STRING(160), allowNull: false, unique: true },
    passwordHash: { type: DataTypes.STRING, allowNull: false },
    role: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'buyer', validate: oneOf(ROLES) },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'active', validate: oneOf(USER_STATUSES) },
    phone: { type: DataTypes.STRING(30) },
    location: { type: DataTypes.STRING(80) },
    bio: { type: DataTypes.STRING(500) },
    avatarUrl: { type: DataTypes.STRING },
    ratingAvg: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0 },
    ratingCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    lastSeenAt: { type: DataTypes.DATE }
  },
  { tableName: 'users' }
);

User.prototype.toJSON = function toJSON() {
  const { passwordHash: _omit, ...rest } = this.get({ plain: true });
  return rest;
};

// Fields that are safe to show to anyone.
export const PUBLIC_USER_FIELDS = ['id', 'name', 'role', 'location', 'bio', 'avatarUrl', 'ratingAvg', 'ratingCount', 'createdAt'];

export const Product = sequelize.define(
  'Product',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    sellerId: { type: DataTypes.INTEGER, allowNull: false },
    name: { type: DataTypes.STRING(120), allowNull: false },
    description: { type: DataTypes.TEXT },
    category: { type: DataTypes.STRING(32), allowNull: false, validate: oneOf(CATEGORIES) },
    // Whole CFA francs, since the currency has no subunit.
    price: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1 } },
    unit: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'kg', validate: oneOf(UNITS) },
    stock: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, validate: { min: 0 } },
    location: { type: DataTypes.STRING(80) },
    imageUrl: { type: DataTypes.STRING },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'active', validate: oneOf(PRODUCT_STATUSES) }
  },
  { tableName: 'products' }
);

export const Order = sequelize.define(
  'Order',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    buyerId: { type: DataTypes.INTEGER, allowNull: false },
    sellerId: { type: DataTypes.INTEGER, allowNull: false },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'pending', validate: oneOf(ORDER_STATUSES) },
    total: { type: DataTypes.INTEGER, allowNull: false },
    paymentMethod: {
      type: DataTypes.STRING(32),
      allowNull: false,
      defaultValue: 'cash_on_delivery',
      validate: oneOf(PAYMENT_METHODS)
    },
    deliveryAddress: { type: DataTypes.STRING(300), allowNull: false },
    contactPhone: { type: DataTypes.STRING(30), allowNull: false },
    note: { type: DataTypes.STRING(500) },
    cancelledBy: { type: DataTypes.STRING(16) },
    // When the order entered each status, for the order timeline.
    confirmedAt: { type: DataTypes.DATE },
    readyAt: { type: DataTypes.DATE },
    deliveredAt: { type: DataTypes.DATE },
    cancelledAt: { type: DataTypes.DATE }
  },
  { tableName: 'orders' }
);

// Name, price and unit are copied at order time so later listing edits don't rewrite history.
export const OrderItem = sequelize.define(
  'OrderItem',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    orderId: { type: DataTypes.INTEGER, allowNull: false },
    productId: { type: DataTypes.INTEGER, allowNull: false },
    productName: { type: DataTypes.STRING(120), allowNull: false },
    unitPrice: { type: DataTypes.INTEGER, allowNull: false },
    unit: { type: DataTypes.STRING(16), allowNull: false },
    quantity: { type: DataTypes.INTEGER, allowNull: false },
    lineTotal: { type: DataTypes.INTEGER, allowNull: false }
  },
  { tableName: 'order_items', timestamps: false }
);

export const Review = sequelize.define(
  'Review',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    orderId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    buyerId: { type: DataTypes.INTEGER, allowNull: false },
    sellerId: { type: DataTypes.INTEGER, allowNull: false },
    rating: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1, max: 5 } },
    comment: { type: DataTypes.STRING(1000) }
  },
  { tableName: 'reviews' }
);

// A conversation is between exactly two users; userAId is always the smaller id.
export const Conversation = sequelize.define(
  'Conversation',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    userAId: { type: DataTypes.INTEGER, allowNull: false },
    userBId: { type: DataTypes.INTEGER, allowNull: false },
    lastMessageText: { type: DataTypes.STRING(200) },
    lastMessageSenderId: { type: DataTypes.INTEGER },
    lastMessageAt: { type: DataTypes.DATE }
  },
  { tableName: 'conversations' }
);

export const Message = sequelize.define(
  'Message',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    conversationId: { type: DataTypes.INTEGER, allowNull: false },
    senderId: { type: DataTypes.INTEGER, allowNull: false },
    // Empty for photo-only messages.
    body: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    imageUrl: { type: DataTypes.STRING },
    productId: { type: DataTypes.INTEGER },
    readAt: { type: DataTypes.DATE }
  },
  { tableName: 'messages', updatedAt: false }
);

export const Report = sequelize.define(
  'Report',
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    reporterId: { type: DataTypes.INTEGER, allowNull: false },
    targetType: { type: DataTypes.STRING(16), allowNull: false, validate: oneOf(REPORT_TARGETS) },
    targetId: { type: DataTypes.INTEGER, allowNull: false },
    reason: { type: DataTypes.STRING(32), allowNull: false, validate: oneOf(REPORT_REASONS) },
    details: { type: DataTypes.STRING(1000) },
    status: { type: DataTypes.STRING(16), allowNull: false, defaultValue: 'open', validate: oneOf(REPORT_STATUSES) },
    adminNote: { type: DataTypes.STRING(1000) },
    resolvedById: { type: DataTypes.INTEGER }
  },
  { tableName: 'reports' }
);

User.hasMany(Product, { foreignKey: 'sellerId', as: 'products' });
Product.belongsTo(User, { foreignKey: 'sellerId', as: 'seller' });

Order.belongsTo(User, { foreignKey: 'buyerId', as: 'buyer' });
Order.belongsTo(User, { foreignKey: 'sellerId', as: 'seller' });
Order.hasMany(OrderItem, { foreignKey: 'orderId', as: 'items' });
OrderItem.belongsTo(Order, { foreignKey: 'orderId' });
OrderItem.belongsTo(Product, { foreignKey: 'productId', as: 'product' });
Order.hasOne(Review, { foreignKey: 'orderId', as: 'review' });

Review.belongsTo(User, { foreignKey: 'buyerId', as: 'buyer' });
Review.belongsTo(User, { foreignKey: 'sellerId', as: 'seller' });
Review.belongsTo(Order, { foreignKey: 'orderId' });

Conversation.belongsTo(User, { foreignKey: 'userAId', as: 'userA' });
Conversation.belongsTo(User, { foreignKey: 'userBId', as: 'userB' });
Conversation.hasMany(Message, { foreignKey: 'conversationId', as: 'messages' });
Message.belongsTo(Conversation, { foreignKey: 'conversationId' });
Message.belongsTo(User, { foreignKey: 'senderId', as: 'sender' });
Message.belongsTo(Product, { foreignKey: 'productId', as: 'product' });

Report.belongsTo(User, { foreignKey: 'reporterId', as: 'reporter' });

export { sequelize };
