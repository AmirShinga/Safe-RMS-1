const db = require('../../config/db');

exports.getBalance = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT balance FROM wallet WHERE user_id = ?', [req.user.id]);
    if (rows.length === 0) return res.status(404).json({ message: 'Wallet not found' });
    res.json({ balance: Number(rows[0].balance) });
  } catch (err) {
    console.error('Get balance error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getTransactions = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const [countResult] = await db.query('SELECT COUNT(*) as total FROM wallet_transactions WHERE user_id = ?', [req.user.id]);
    const total = countResult[0].total;

    const [rows] = await db.query(`
      SELECT type, amount, description, created_at
      FROM wallet_transactions WHERE user_id = ?
      ORDER BY created_at DESC LIMIT ? OFFSET ?
    `, [req.user.id, parseInt(limit), offset]);

    res.json({ transactions: rows, total, page: parseInt(page), totalPages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    console.error('Get transactions error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.credit = async (req, res) => {
  const { matric, amount } = req.body;

  try {
    const [users] = await db.query('SELECT id FROM users WHERE matric = ? AND role = "student"', [matric]);
    if (users.length === 0) return res.status(404).json({ message: 'Student not found with that matric number' });

    const userId = users[0].id;

    await db.query('UPDATE wallet SET balance = balance + ? WHERE user_id = ?', [amount, userId]);
    await db.query('INSERT INTO wallet_transactions (user_id, type, amount, description) VALUES (?, "topup", ?, "Credited by staff")', [userId, amount]);

    const [balanceRows] = await db.query('SELECT balance FROM wallet WHERE user_id = ?', [userId]);
    const newBalance = Number(balanceRows[0].balance);

    const io = req.app.get('io');
    if (io) io.to(`user-${userId}`).emit('wallet-updated', { userId, newBalance });

    res.json({ message: `₦${amount} credited successfully to ${matric}` });
  } catch (err) {
    console.error('Credit wallet error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.withdraw = async (req, res) => {
  const { matric, amount } = req.body;

  try {
    const [users] = await db.query('SELECT id FROM users WHERE matric = ? AND role = "student"', [matric]);
    if (users.length === 0) return res.status(404).json({ message: 'Student not found with that matric number' });

    const userId = users[0].id;

    const [wallet] = await db.query('SELECT balance FROM wallet WHERE user_id = ?', [userId]);
    if (wallet.length === 0) return res.status(404).json({ message: 'Wallet not found' });
    if (Number(wallet[0].balance) < amount) return res.status(400).json({ message: 'Insufficient wallet balance' });

    await db.query('UPDATE wallet SET balance = balance - ? WHERE user_id = ?', [amount, userId]);
    await db.query('INSERT INTO wallet_transactions (user_id, type, amount, description) VALUES (?, "withdraw", ?, "Withdrawn by staff")', [userId, -amount]);

    const [balanceRows] = await db.query('SELECT balance FROM wallet WHERE user_id = ?', [userId]);
    const newBalance = Number(balanceRows[0].balance);

    const io = req.app.get('io');
    if (io) io.to(`user-${userId}`).emit('wallet-updated', { userId, newBalance });

    res.json({ message: `₦${amount} withdrawn successfully from ${matric}` });
  } catch (err) {
    console.error('Withdraw error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
