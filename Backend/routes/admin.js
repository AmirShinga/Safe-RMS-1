const express = require('express');
const router = express.Router();
const db = require('../config/db');
const bcrypt = require('bcryptjs');
const { auth, roleCheck } = require('../middleware/auth');

// Get all students
router.get('/students', auth, roleCheck('admin'), async (req, res) => {
  try {
    const [students] = await db.query(`
      SELECT id, name, matric, email, rfid_code, created_at 
      FROM users 
      WHERE role = 'student' 
      ORDER BY created_at DESC
    `);
    res.json(students);
  } catch (err) {
    console.error('Get students error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all staff 
router.get('/staff', auth, roleCheck('admin'), async (req, res) => {
  try {
    const [staff] = await db.query(`
      SELECT id, name, email, created_at 
      FROM users 
      WHERE role = 'staff' 
      ORDER BY created_at DESC
    `);
    res.json(staff);
  } catch (err) {
    console.error('Get staff error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all payments/orders 
router.get('/payments', auth, roleCheck('admin'), async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;

    const [countResult] = await db.query('SELECT COUNT(*) as total FROM orders');
    const total = countResult[0].total;

    const [orders] = await db.query(`
      SELECT 
        o.id,
        o.total,
        o.payment_method,
        o.status,
        o.location,
        o.created_at,
        u.name AS student_name,
        u.matric,
        u.email
      FROM orders o
      JOIN users u ON o.user_id = u.id
      ORDER BY o.created_at DESC
      LIMIT ? OFFSET ?
    `, [limit, offset]);

    res.json({ orders, total, page, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    console.error('Get payments error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Create staff account 
router.post('/staff', auth, roleCheck('admin'), async (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required' });
  }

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
});

// Edit student details 
router.patch('/student/:id', auth, roleCheck('admin'), async (req, res) => {
  const { id } = req.params;
  const { name, email, rfid_code } = req.body;

  if (!name && email === undefined && rfid_code === undefined) {
    return res.status(400).json({ message: 'At least one field to update is required' });
  }

  try {
    const updates = [];
    const values = [];

    if (name !== undefined) {
      updates.push('name = ?');
      values.push(name.trim());
    }
    if (email !== undefined) {
      updates.push('email = ?');
      values.push(email?.trim() || null);
    }
    if (rfid_code !== undefined) {
      updates.push('rfid_code = ?');
      values.push(rfid_code?.trim() || null);
    }

    values.push(id);

    const [result] = await db.query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = ? AND role = 'student'`,
      values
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
});

// Reset any user's password
router.patch('/user/:id/password', auth, roleCheck('admin'), async (req, res) => {
  const { id } = req.params;
  const { password } = req.body;

  if (!password || password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  try {
    console.log(`Admin password reset attempt for user ID: ${id}`);

    // Hash the new password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const [result] = await db.query(
      'UPDATE users SET password = ? WHERE id = ?',
      [hashedPassword, id]
    );

    if (result.affectedRows === 0) {
      console.log(`Password reset failed: User ID ${id} not found`);
      return res.status(404).json({ message: 'User not found' });
    }

    console.log(`Password successfully reset (hashed) for user ID: ${id}`);

    res.json({ message: 'Password reset successfully' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ message: 'Server error during password reset' });
  }
});

// Delete student 
router.delete('/student/:id', auth, roleCheck('admin'), async (req, res) => {
  const { id } = req.params;

  try {
    await db.query('START TRANSACTION');

    // Clean related data
    await db.query('DELETE FROM wallet WHERE user_id = ?', [id]);
    await db.query('DELETE FROM feedback WHERE user_id = ?', [id]);
    await db.query('DELETE FROM wallet_transactions WHERE user_id = ?', [id]);
    await db.query('DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE user_id = ?)', [id]);
    await db.query('DELETE FROM orders WHERE user_id = ?', [id]);

    // Delete the student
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
});

module.exports = router;