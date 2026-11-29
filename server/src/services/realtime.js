import { Op } from 'sequelize';
import { Server } from 'socket.io';
import { config } from '../config.js';
import { userFromToken } from '../middleware/auth.js';
import { Conversation, User } from '../models/index.js';

let io = null;
// userId -> number of open sockets (a user may have several tabs or devices).
const connections = new Map();

const userRoom = (userId) => `user:${userId}`;

export const isOnline = (userId) => connections.has(userId);

export function emitToUsers(userIds, event, payload) {
  if (!io) return;
  for (const userId of new Set(userIds)) {
    io.to(userRoom(userId)).emit(event, payload);
  }
}

const logError = (err) => console.error('realtime:', err.message);

async function conversationPartnerIds(userId) {
  const conversations = await Conversation.findAll({
    where: { [Op.or]: [{ userAId: userId }, { userBId: userId }] },
    attributes: ['userAId', 'userBId']
  });
  return conversations.map((c) => (c.userAId === userId ? c.userBId : c.userAId));
}

// Presence is only shared with people the user has a conversation with.
async function announcePresence(userId, online, lastSeenAt = null) {
  emitToUsers(await conversationPartnerIds(userId), 'presence', { userId, online, lastSeenAt });
}

/** Returns the other participant if `userId` belongs to the conversation, otherwise null. */
async function otherParticipant(conversationId, userId, cache) {
  if (cache.has(conversationId)) return cache.get(conversationId);
  const conversation = await Conversation.findByPk(conversationId, { attributes: ['userAId', 'userBId'] });
  let otherId = null;
  if (conversation?.userAId === userId) otherId = conversation.userBId;
  else if (conversation?.userBId === userId) otherId = conversation.userAId;
  cache.set(conversationId, otherId);
  return otherId;
}

// Every socket must present a valid token; it then joins a private room for its user.
export function attachRealtime(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: config.clientOrigins }
  });

  io.use(async (socket, next) => {
    try {
      const user = await userFromToken(socket.handshake.auth?.token);
      socket.data.userId = user.id;
      next();
    } catch (err) {
      next(new Error(err.message || 'Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const { userId } = socket.data;
    const partnerCache = new Map();
    socket.join(userRoom(userId));

    const openSockets = (connections.get(userId) || 0) + 1;
    connections.set(userId, openSockets);
    if (openSockets === 1) announcePresence(userId, true).catch(logError);

    socket.on('typing', async (payload) => {
      try {
        const conversationId = Number(payload?.conversationId);
        if (!Number.isInteger(conversationId)) return;
        const otherId = await otherParticipant(conversationId, userId, partnerCache);
        if (otherId) emitToUsers([otherId], 'typing', { conversationId, userId, isTyping: Boolean(payload.isTyping) });
      } catch (err) {
        logError(err);
      }
    });

    socket.on('disconnect', async () => {
      const remaining = (connections.get(userId) || 1) - 1;
      if (remaining > 0) {
        connections.set(userId, remaining);
        return;
      }
      connections.delete(userId);
      try {
        const lastSeenAt = new Date();
        await User.update({ lastSeenAt }, { where: { id: userId } });
        await announcePresence(userId, false, lastSeenAt);
      } catch (err) {
        logError(err);
      }
    });
  });

  return io;
}
