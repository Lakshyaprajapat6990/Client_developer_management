const multer = require('multer');
module.exports = (err, _req, res, _next) => {
  let status = err.status || 500;
  let message = err.message || 'Server error';
  if (err instanceof multer.MulterError) { status = 400; message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large' : message; }
  if (err.name === 'ValidationError') { status = 400; message = Object.values(err.errors).map((e) => e.message).join(', '); }
  if (err.name === 'CastError') { status = 400; message = 'Invalid identifier'; }
  if (err.code === 11000) { status = 409; message = 'A record with these details already exists'; }
  if (status >= 500) { console.error(err); if (process.env.NODE_ENV === 'production') message = 'Server error'; }
  res.status(status).json({ message, details: err.details });
};
