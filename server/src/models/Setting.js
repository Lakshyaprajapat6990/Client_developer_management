const mongoose = require('mongoose');
const DEFAULTS = {
  staleHours: 48,
  deadlineWarnHours: 48,
  unreadClientHours: 4,
  clientInfoReminderHours: 24,
  dailySummaryHour: 9,
  cronMinutes: 15,
};
const settingSchema = new mongoose.Schema({ _id: { type: String, default: 'reminders' }, values: { type: Object, default: () => ({ ...DEFAULTS }) } });
const Setting = mongoose.model('Setting', settingSchema);
Setting.DEFAULTS = DEFAULTS;
Setting.getReminders = async () => {
  const doc = await Setting.findById('reminders').lean();
  return { ...DEFAULTS, ...(doc?.values || {}) };
};
module.exports = Setting;
