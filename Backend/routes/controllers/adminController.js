const db = require('../../config/db');
const bcrypt = require('bcryptjs');

exports.getStudents = async (req, res) => {
  try {
    const [students] = await db.query(
      'SELECT id, name, matric, email, created_at FROM users WHERE role = ? ORDER BY created_at DESC',
      ['student']
    );
    res.json(students);
  } catch (err) {
    console.error('Get students error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getStaff = async (req, res) => {
  try {
    const [staff] = await db.query(
      'SELECT id, name, email, created_at FROM users WHERE role = ? ORDER BY created_at DESC',
      ['staff']
    );
    res.json(staff);
  } catch (err) {
    console.error('Get staff error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getPayments = async (req, res) => {
  try {
    const { method, status, page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const where = [];
    const params = [];

    if (method) { where.push('o.payment_method = ?'); params.push(method); }
    if (status) { where.push('o.status = ?'); params.push(status); }

    const whereClause = where.length > 0 ? ' AND ' + where.join(' AND ') : '';

    const [countResult] = await db.query(
      'SELECT COUNT(*) as total FROM orders o WHERE 1=1' + whereClause, params
    );
    const total = countResult[0].total;

    const [orders] = await db.query(`
      SELECT o.id, o.total, o.payment_method, o.status, o.location, o.created_at,
             u.name AS student_name, u.matric
      FROM orders o
      JOIN users u ON o.user_id = u.id
      WHERE 1=1${whereClause}
      ORDER BY o.created_at DESC
      LIMIT ? OFFSET ?
    `, [...params, parseInt(limit), offset]);

    res.json({ orders, total, page: parseInt(page), totalPages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    console.error('Get payments error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.createStaff = async (req, res) => {
  const { name, email, password } = req.body;

  try {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const [result] = await db.query(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, "staff")',
      [name.trim(), email.trim(), hashedPassword]
    );

    res.status(201).json({ message: 'Staff account created successfully', staffId: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      res.status(400).json({ message: 'Email already exists' });
    } else {
      console.error('Create staff error:', err);
      res.status(500).json({ message: 'Server error' });
    }
  }
};

exports.updateStudent = async (req, res) => {
  const { id } = req.params;
  const { name, email } = req.body;

  try {
    const updates = [];
    const values = [];

    if (name !== undefined) { updates.push('name = ?'); values.push(name.trim()); }
    if (email !== undefined) { updates.push('email = ?'); values.push(email?.trim() || null); }

    values.push(id);

    const [result] = await db.query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ? AND role = 'student'`, values
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Student not found or not a student' });
    }

    res.json({ message: 'Student updated successfully' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      res.status(400).json({ message: 'Email already in use' });
    } else {
      console.error('Edit student error:', err);
      res.status(500).json({ message: 'Server error' });
    }
  }
};

exports.resetUserPassword = async (req, res) => {
  const { id } = req.params;
  const { password } = req.body;

  try {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const [result] = await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ message: 'Password reset successfully' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ message: 'Server error during password reset' });
  }
};

exports.deleteStudent = async (req, res) => {
  const { id } = req.params;

  try {
    await db.query('START TRANSACTION');

    await db.query('DELETE FROM wallet WHERE user_id = ?', [id]);
    await db.query('DELETE FROM feedback WHERE user_id = ?', [id]);
    await db.query('DELETE FROM wallet_transactions WHERE user_id = ?', [id]);
    await db.query('DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE user_id = ?)', [id]);
    await db.query('DELETE FROM orders WHERE user_id = ?', [id]);

    const [result] = await db.query('DELETE FROM users WHERE id = ? AND role = "student"', [id]);

    if (result.affectedRows === 0) {
      await db.query('ROLLBACK');
      return res.status(404).json({ message: 'Student not found or not a student' });
    }

    await db.query('COMMIT');
    res.json({ message: 'Student deleted successfully' });
  } catch (err) {
    await db.query('ROLLBACK');
    console.error('Delete student error:', err);
    res.status(500).json({ message: 'Failed to delete student' });
  }
};
