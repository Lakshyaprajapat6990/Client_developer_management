const { ActivityLog, Ticket } = require('../models');
async function log(ticket, user, action, { previousValue, newValue, description, internal = false, touch = true, project, client } = {}) {
  const entry = await ActivityLog.create({
    ticket: ticket?._id, project: project || ticket?.project?._id || ticket?.project, client: client || ticket?.client?._id || ticket?.client,
    actor: user?._id, actorName: user?.name || 'System', actorRole: user?.role || 'system', action, previousValue, newValue, description, internal,
  });
  if (ticket && touch && !internal) {
    const set = { lastActivityAt: new Date() };
    if (user?.role === 'client') set.lastClientActivityAt = new Date();
    await Ticket.updateOne({ _id: ticket._id }, { $set: set });
  }
  return entry;
}
module.exports = { log };
