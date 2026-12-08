const { Notification, User } = require('../models');
const { emitToUser } = require('./socket');
// Single entry point for notifications. Email delivery can be added here later (see emailedAt).
async function notify({ recipient, type, title, message = '', ticket, dedupeKey }) {
  if (!recipient) return null;
  try {
    const n = await Notification.create({ recipient, type, title, message, ticket: ticket?._id || ticket, link: ticket ? `/tickets/${ticket._id || ticket}` : undefined, dedupeKey });
    emitToUser(recipient, 'notification', n.toJSON());
    return n;
  } catch (e) {
    if (e.code === 11000) return null; // duplicate reminder suppressed
    throw e;
  }
}
async function notifyDevelopers(ticket, data) {
  const ids = ticket?.developer ? [ticket.developer] : (await User.find({ role: 'developer', isActive: true }).select('_id')).map((u) => u._id);
  return Promise.all(ids.map((id) => notify({ ...data, recipient: id, ticket, dedupeKey: data.dedupeKey ? `${data.dedupeKey}:${id}` : undefined })));
}
const notifyClient = (ticket, data) => notify({ ...data, recipient: ticket.client, ticket });
const pushTicketUpdate = (ticket) => {
  emitToUser(ticket.client, 'ticket:updated', { id: ticket._id.toString() });
  if (ticket.developer) emitToUser(ticket.developer, 'ticket:updated', { id: ticket._id.toString() });
};
module.exports = { notify, notifyDevelopers, notifyClient, pushTicketUpdate };
