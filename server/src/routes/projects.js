const router = require('express').Router();
const { Project, Ticket, ActivityLog, User } = require('../models');
const { requireRole } = require('../middleware/auth');
const { AppError, asyncH } = require('../utils/AppError');
const { str, oneOf, objectId } = require('../utils/validate');
const { clientScope } = require('../services/access');
const { log } = require('../services/activity');
router.get('/', asyncH(async (req, res) => {
  const filter = clientScope(req);
  if (req.user.role === 'developer' && req.query.client) filter.client = objectId(req.query.client, 'client');
  const projects = await Project.find(filter).populate('client', 'name company').sort({ createdAt: -1 }).lean();
  const counts = await Ticket.aggregate([{ $match: { project: { $in: projects.map((p) => p._id) }, deletedAt: null } }, { $group: { _id: { p: '$project', s: '$status' }, n: { $sum: 1 } } }]);
  res.json({ projects: projects.map((p) => {
    const stats = { not_started: 0, in_progress: 0, on_hold: 0, completed: 0 };
    counts.filter((x) => x._id.p.equals(p._id)).forEach((x) => { stats[x._id.s] = x.n; });
    return { ...p, stats, total: Object.values(stats).reduce((a, b) => a + b, 0) };
  }) });
}));
router.get('/:id', asyncH(async (req, res) => {
  const project = await Project.findOne({ _id: req.params.id, ...clientScope(req) }).populate('client', 'name company').lean();
  if (!project) throw new AppError(404, 'Project not found');
  const tickets = await Ticket.find({ project: project._id, deletedAt: null }).sort({ updatedAt: -1 }).select('ticketId title status priority deadline updatedAt createdAt').lean();
  const actFilter = { project: project._id };
  if (req.user.role === 'client') actFilter.internal = false;
  const activity = await ActivityLog.find(actFilter).sort({ createdAt: -1 }).limit(30).populate('ticket', 'ticketId title').lean();
  res.json({ project, tickets, activity });
}));
router.post('/', requireRole('developer'), asyncH(async (req, res) => {
  const clientId = objectId(req.body.client, 'client', true);
  const client = await User.findOne({ _id: clientId, role: 'client' });
  if (!client) throw new AppError(400, 'Client not found');
  const project = await Project.create({
    name: str(req.body.name, { name: 'Project name', required: true, max: 120 }),
    description: str(req.body.description, { name: 'Description', max: 5000 }) || '',
    client: client._id,
  });
  await log(null, req.user, 'project_created', { description: `Project "${project.name}" created`, project: project._id, client: client._id });
  res.status(201).json({ project });
}));
router.patch('/:id', requireRole('developer'), asyncH(async (req, res) => {
  const p = await Project.findById(req.params.id);
  if (!p) throw new AppError(404, 'Project not found');
  const before = p.status;
  const name = str(req.body.name, { name: 'Project name', max: 120 }); if (name) p.name = name;
  if (req.body.description !== undefined) p.description = str(req.body.description, { name: 'Description', max: 5000 }) || '';
  const status = oneOf(req.body.status, ['active', 'paused', 'completed', 'archived'], 'status'); if (status) p.status = status;
  await p.save();
  if (status && status !== before) {
    await log(null, req.user, 'project_status_changed', { previousValue: before, newValue: status, description: `Project status changed to ${status}`, project: p._id, client: p.client });
  }
  res.json({ project: p });
}));
module.exports = router;
