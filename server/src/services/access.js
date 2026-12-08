const { Ticket } = require('../models');
const { AppError } = require('../utils/AppError');
// Loads a ticket and enforces ownership: clients only ever see their own tickets.
async function loadTicket(req, id = req.params.id) {
  const q = Ticket.findById(id);
  const ticket = await q;
  if (!ticket) throw new AppError(404, 'Ticket not found');
  if (req.user.role === 'client' && (!ticket.client.equals(req.user._id) || ticket.deletedAt)) throw new AppError(404, 'Ticket not found');
  return ticket;
}
const clientScope = (req) => (req.user.role === 'client' ? { client: req.user._id } : {});
module.exports = { loadTicket, clientScope };
