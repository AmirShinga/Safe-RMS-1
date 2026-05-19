const db = require('../../config/db');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const sendEmail = require('../../utils/sendEmails');

exports.login = async (req, res) => {
  const { identifier, password } = req.body;

  try {
    const [users] = await db.query(
      'SELECT * FROM users WHERE matric = ? OR email = ?',
      [identifier, identifier]
    );

    if (users.length === 0) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const user = users[0];

    let isMatch;
    const isHashed = user.password && user.password.startsWith('$2');
    if (isHashed) {
      isMatch = await bcrypt.compare(password, user.password);
    } else {
      isMatch = password === user.password;
      if (isMatch) {
        const salt = await bcrypt.genSalt(10);
        const hashed = await bcrypt.hash(password, salt);
        await db.query('UPDATE users SET password = ? WHERE id = ?', [hashed, user.id]);
      }
    }

    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: { id: user.id, name: user.name, matric: user.matric, email: user.email, role: user.role }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.register = async (req, res) => {
  const { name, matric, email, password } = req.body;

  try {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const [result] = await db.query(
      'INSERT INTO users (name, matric, email, password, role) VALUES (?, ?, ?, ?, "student")',
      [name, matric, email || null, hashedPassword]
    );

    await db.query('INSERT INTO wallet (user_id, balance) VALUES (?, 0.00)', [result.insertId]);

    res.status(201).json({ message: 'Student registered successfully' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      const field = err.sqlMessage.includes('matric') ? 'Matric number' : 'Email';
      res.status(400).json({ message: `${field} already exists` });
    } else {
      console.error('Registration error:', err);
      res.status(500).json({ message: 'Server error' });
    }
  }
};

exports.registerBulk = async (req, res) => {
  const { students } = req.body;

  const success = [];
  const errors = [];

  for (let i = 0; i < students.length; i++) {
    const row = students[i] || {};
    const name = String(row.name ?? '').trim();
    const matric = String(row.matric ?? '').trim();
    const email = String(row.email ?? '').trim() || null;
    const password = String(row.password ?? '').trim();

    if (!name || !matric || !password) {
      errors.push(`Row ${i + 1}: Missing required field: name, matric, or password`);
      continue;
    }

    try {
      const [existing] = await db.query(
        'SELECT id FROM users WHERE matric = ? OR (email IS NOT NULL AND email = ?)',
        [matric, email]
      );

      if (existing.length > 0) {
        errors.push(`Row ${i + 1}: Duplicate matric or email: ${matric}`);
        continue;
      }

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      const [result] = await db.query(
        'INSERT INTO users (name, matric, email, password, role) VALUES (?, ?, ?, ?, "student")',
        [name, matric, email, hashedPassword]
      );

      await db.query('INSERT INTO wallet (user_id, balance) VALUES (?, 0.00)', [result.insertId]);
      success.push(matric);
    } catch (err) {
      const reason = err.code === 'ER_DUP_ENTRY'
        ? `Duplicate matric or email for ${matric}`
        : (err.message || 'Database error');
      errors.push(`Row ${i + 1}: ${reason}`);
    }
  }

  res.json({
    message: 'Bulk registration complete',
    successful: success.length,
    failed: errors.length,
    details: { success, errors }
  });
};

exports.forgotPassword = async (req, res) => {
  const { email } = req.body;

  try {
    const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(404).json({ message: 'Email not found' });
    }

    const user = users[0];
    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiry = Date.now() + 3600000;

    await db.query(
      'UPDATE users SET reset_token = ?, reset_token_expiry = ? WHERE id = ?',
      [resetToken, resetTokenExpiry, user.id]
    );

    const os = require('os');
    const ifaces = os.networkInterfaces();
    const ip = Object.values(ifaces).flat().find(i => i.family === 'IPv4' && !i.internal)?.address || 'localhost';
    const frontendPort = 5173;
    const resetUrl = `http://${ip}:${frontendPort}/reset-password/${resetToken}`;

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 12px;">
        <h2 style="color: #f97316; text-align: center;">Password Reset Request</h2>
        <p>Hello ${user.name},</p>
        <p>You requested a password reset for your RestaurantHub account.</p>
        <p>Click the button below to set a new password. This link expires in 1 hour:</p>
        <div style="text-align: center; margin: 30px 0;">
          <a href="${resetUrl}" style="background: #f97316; color: white; padding: 16px 32px; text-decoration: none; border-radius: 12px; font-weight: bold; font-size: 1.1rem;">Reset Password</a>
        </div>
        <p>If you didn't request this, please ignore this email.</p>
        <hr>
        <p style="color: #888; font-size: 0.9rem;">RestaurantHub - Campus Dining System</p>
      </div>
    `;

    try {
      await sendEmail(email, 'Password Reset - RestaurantHub', html);
    } catch (emailErr) {
      console.error('Email send failed:', emailErr.message);
      console.log('Reset URL (copy this):', resetUrl);
    }
    res.json({ message: 'Password reset link sent to your email' });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ message: 'Failed to send reset email' });
  }
};

exports.resetPassword = async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  try {
    const [users] = await db.query(
      'SELECT * FROM users WHERE reset_token = ? AND reset_token_expiry > ?',
      [token, Date.now()]
    );

    if (users.length === 0) {
      return res.status(400).json({ message: 'Invalid or expired reset token' });
    }

    const user = users[0];
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    await db.query(
      'UPDATE users SET password = ?, reset_token = NULL, reset_token_expiry = NULL WHERE id = ?',
      [hashedPassword, user.id]
    );

    res.json({ message: 'Password reset successful. You can now log in with your new password.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user.id;

  try {
    const [users] = await db.query('SELECT password FROM users WHERE id = ?', [userId]);
    if (users.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }

    const user = users[0];

    let isMatch;
    const isHashed = user.password && user.password.startsWith('$2');
    if (isHashed) {
      isMatch = await bcrypt.compare(currentPassword, user.password);
    } else {
      isMatch = currentPassword === user.password;
    }

    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedPassword, userId]);
    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    console.error('Change password error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
