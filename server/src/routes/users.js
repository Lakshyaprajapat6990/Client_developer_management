const router = require('express').Router();
const { User, Ticket, Project } = require('../models');
const { requireRole } = require('../middleware/auth');
const { AppError, asyncH } = require('../utils/AppError');
const { str } = require('../utils/validate');
router.use(requireRole('developer'));
router.get('/clients', asyncH(async (_req, res) => {
  const clients = await User.find({ role: 'client' }).sort({ name: 1 }).lean();
  const counts = await Ticket.aggregate([{ $match: { deletedAt: null } }, { $group: { _id: { c: '$client', s: '$status' }, n: { $sum: 1 } } }]);
  const projCounts = await Project.aggregate([{ $group: { _id: '$client', n: { $sum: 1 } } }]);
  res.json({ clients: clients.map((c) => {
    const stats = { not_started: 0, in_progress: 0, on_hold: 0, completed: 0 };
    counts.filter((x) => x._id.c.equals(c._id)).forEach((x) => { stats[x._id.s] = x.n; });
    delete c.passwordHash;
    return { ...c, stats, projects: projCounts.find((p) => p._id.equals(c._id))?.n || 0 };
  }) });
}));
router.post('/clients', asyncH(async (req, res) => {
  const name = str(req.body.name, { name: 'Name', required: true, max: 100 });
  const email = str(req.body.email, { name: 'Email', required: true, max: 200 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError(400, 'Invalid email');
  const password = str(req.body.password, { name: 'Password', required: true, min: 8, max: 200 });
  const company = str(req.body.company, { name: 'Company', max: 120 });
  const user = await User.create({ name, email, company, role: 'client', passwordHash: await User.hashPassword(password) });
  res.status(201).json({ client: user });
}));
router.patch('/clients/:id', asyncH(async (req, res) => {
  const u = await User.findOne({ _id: req.params.id, role: 'client' });
  if (!u) throw new AppError(404, 'Client not found');
  if (req.body.isActive !== undefined) u.isActive = !!req.body.isActive;
  const name = str(req.body.name, { name: 'Name', max: 100 }); if (name) u.name = name;
  if (req.body.company !== undefined) u.company = str(req.body.company, { name: 'Company', max: 120 }) || '';
  await u.save();
  res.json({ client: u });
}));
module.exports = router;
