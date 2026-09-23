import { DataTypes } from 'sequelize';

// Photo messages, per-status order timestamps (for the order timeline) and "last seen" for chat presence.
export async function up(qi) {
  await qi.addColumn('messages', 'imageUrl', { type: DataTypes.STRING });
  for (const column of ['confirmedAt', 'readyAt', 'deliveredAt', 'cancelledAt']) {
    await qi.addColumn('orders', column, { type: DataTypes.DATE });
  }
  await qi.addColumn('users', 'lastSeenAt', { type: DataTypes.DATE });
}

export async function down(qi) {
  await qi.removeColumn('users', 'lastSeenAt');
  for (const column of ['confirmedAt', 'readyAt', 'deliveredAt', 'cancelledAt']) {
    await qi.removeColumn('orders', column);
  }
  await qi.removeColumn('messages', 'imageUrl');
}
