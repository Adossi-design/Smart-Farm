import { Router } from 'express';
import { fn, col, Op } from 'sequelize';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import { writeLimiter } from '../middleware/rateLimit.js';
import { imageUpload } from '../middleware/upload.js';
import { Conversation, Message, Product, User } from '../models/index.js';
import { emitToUsers, isOnline } from '../services/realtime.js';
import { saveImage } from '../services/storage.js';
import { idSchema } from './helpers.js';

const router = Router();
router.use(requireAuth);

const PAGE_SIZE = 40;
const PARTICIPANT_FIELDS = ['id', 'name', 'avatarUrl', 'role', 'status', 'location', 'ratingAvg', 'ratingCount', 'lastSeenAt'];

const startSchema = z.object({ userId: idSchema });
const sendSchema = z.object({
  body: z.string().trim().max(2000).default(''),
  productId: idSchema.optional()
});
const historySchema = z.object({ before: idSchema.optional().catch(undefined) });

const participantIncludes = [
  { model: User, as: 'userA', attributes: PARTICIPANT_FIELDS },
  { model: User, as: 'userB', attributes: PARTICIPANT_FIELDS }
];
const productSummary = { model: Product, as: 'product', attributes: ['id', 'name', 'imageUrl', 'price', 'unit', 'category'] };

const otherUserOf = (conversation, userId) => (conversation.userAId === userId ? conversation.userB : conversation.userA);

const shapeConversation = (conversation, userId, { unreadCount = 0, lastMessageRead = false } = {}) => {
  const other = otherUserOf(conversation, userId);
  return {
    id: conversation.id,
    otherUser: other && { ...other.toJSON(), online: isOnline(other.id) },
    lastMessageText: conversation.lastMessageText,
    lastMessageSenderId: conversation.lastMessageSenderId,
    lastMessageAt: conversation.lastMessageAt,
    // Whether the other person has read everything I sent (for the ✓✓ in the list).
    lastMessageRead,
    unreadCount
  };
};

const countBy = async (where) => {
  const rows = await Message.findAll({
    where,
    attributes: ['conversationId', [fn('COUNT', col('id')), 'count']],
    group: ['conversationId'],
    raw: true
  });
  return new Map(rows.map((row) => [row.conversationId, Number(row.count)]));
};

const unreadWhere = (userId, conversationIds) => ({
  senderId: { [Op.ne]: userId },
  readAt: null,
  ...(conversationIds ? { conversationId: conversationIds } : {})
});

async function findMyConversation(req) {
  const conversation = await Conversation.findByPk(idSchema.parse(req.params.id), { include: participantIncludes });
  if (!conversation || ![conversation.userAId, conversation.userBId].includes(req.user.id)) {
    throw new HttpError(404, 'Conversation not found');
  }
  return conversation;
}

const myConversationIds = async (userId) =>
  (
    await Conversation.findAll({
      where: { [Op.or]: [{ userAId: userId }, { userBId: userId }] },
      attributes: ['id']
    })
  ).map((c) => c.id);

// Returns the existing conversation with a user, or starts one.
router.post('/', async (req, res) => {
  const { userId } = startSchema.parse(req.body);
  if (userId === req.user.id) throw new HttpError(400, 'You cannot message yourself');

  const other = await User.findByPk(userId);
  if (!other || other.status !== 'active') throw new HttpError(404, 'User not found');

  const [userAId, userBId] = [req.user.id, userId].sort((a, b) => a - b);
  const [conversation] = await Conversation.findOrCreate({ where: { userAId, userBId } });
  await conversation.reload({ include: participantIncludes });
  res.json({ conversation: shapeConversation(conversation, req.user.id) });
});

router.get('/', async (req, res) => {
  const conversations = await Conversation.findAll({
    where: { [Op.or]: [{ userAId: req.user.id }, { userBId: req.user.id }] },
    include: participantIncludes,
    order: [
      ['lastMessageAt', 'DESC'],
      ['id', 'DESC']
    ]
  });

  const ids = conversations.map((c) => c.id);
  const [unreadForMe, unreadByThem] = ids.length
    ? await Promise.all([
        countBy(unreadWhere(req.user.id, ids)),
        countBy({ conversationId: ids, senderId: req.user.id, readAt: null })
      ])
    : [new Map(), new Map()];

  res.json({
    items: conversations.map((c) =>
      shapeConversation(c, req.user.id, {
        unreadCount: unreadForMe.get(c.id) || 0,
        lastMessageRead: c.lastMessageSenderId === req.user.id && !unreadByThem.get(c.id)
      })
    )
  });
});

router.get('/unread-count', async (req, res) => {
  const ids = await myConversationIds(req.user.id);
  const count = ids.length ? await Message.count({ where: unreadWhere(req.user.id, ids) }) : 0;
  res.json({ count });
});

router.get('/:id', async (req, res) => {
  const conversation = await findMyConversation(req);
  res.json({ conversation: shapeConversation(conversation, req.user.id) });
});

// Newest page first; pass ?before=<messageId> to load older messages. Returned oldest → newest.
router.get('/:id/messages', async (req, res) => {
  const conversation = await findMyConversation(req);
  const { before } = historySchema.parse(req.query);

  const where = { conversationId: conversation.id };
  if (before) where.id = { [Op.lt]: before };

  const rows = await Message.findAll({
    where,
    include: [productSummary],
    order: [['id', 'DESC']],
    limit: PAGE_SIZE + 1
  });
  const hasMore = rows.length > PAGE_SIZE;
  res.json({ items: rows.slice(0, PAGE_SIZE).reverse(), hasMore });
});

// Accepts JSON, or multipart with an optional "image" for photo messages.
router.post('/:id/messages', writeLimiter, imageUpload, async (req, res) => {
  const conversation = await findMyConversation(req);
  const { body, productId } = sendSchema.parse(req.body);
  if (!body && !req.file) throw new HttpError(400, 'Message cannot be empty');

  const recipient = otherUserOf(conversation, req.user.id);
  if (!recipient || recipient.status !== 'active') {
    throw new HttpError(409, 'This user is no longer available to message');
  }
  if (productId && !(await Product.findByPk(productId))) {
    throw new HttpError(404, 'Listing not found');
  }

  const imageUrl = req.file ? await saveImage(req.file, 'messages') : null;
  const message = await Message.create({ conversationId: conversation.id, senderId: req.user.id, body, imageUrl, productId });
  await conversation.update({
    lastMessageText: (body || '📷 Photo').slice(0, 200),
    lastMessageSenderId: req.user.id,
    lastMessageAt: message.createdAt
  });
  await message.reload({ include: [productSummary] });

  emitToUsers([req.user.id, recipient.id], 'message:new', { conversationId: conversation.id, message });
  res.status(201).json({ message });
});

router.post('/:id/read', async (req, res) => {
  const conversation = await findMyConversation(req);
  const [updated] = await Message.update(
    { readAt: new Date() },
    { where: unreadWhere(req.user.id, [conversation.id]) }
  );
  if (updated > 0) {
    emitToUsers([otherUserOf(conversation, req.user.id).id, req.user.id], 'messages:read', {
      conversationId: conversation.id,
      readerId: req.user.id
    });
  }
  res.json({ updated });
});

export default router;
