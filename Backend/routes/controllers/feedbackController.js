const db = require('../../config/db');

exports.submit = async (req, res) => {
  const { rating, comment } = req.body;
  const user_id = req.user.id;

  try {
    await db.query('INSERT INTO feedback (user_id, rating, comment) VALUES (?, ?, ?)', [user_id, rating, comment || null]);
    res.status(201).json({ message: 'Feedback submitted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getAll = async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const [countResult] = await db.query('SELECT COUNT(*) as total FROM feedback');
    const total = countResult[0].total;

    const [feedback] = await db.query(`
      SELECT f.id, f.rating, f.comment, f.created_at, u.name as student_name, u.matric
      FROM feedback f JOIN users u ON f.user_id = u.id
      ORDER BY f.created_at DESC LIMIT ? OFFSET ?
    `, [parseInt(limit), offset]);

    res.json({ feedback, total, page: parseInt(page), totalPages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
