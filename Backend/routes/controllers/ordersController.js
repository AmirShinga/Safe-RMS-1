const db = require('../../config/db');

const getOrderWithDetails = async (id) => {
  const [rows] = await db.query(`
    SELECT o.*, u.name AS student_name, u.matric,
      GROUP_CONCAT(CONCAT(d.name, ' (x', oi.quantity, ')') SEPARATOR ', ') AS items
    FROM orders o JOIN users u ON o.user_id = u.id
    LEFT JOIN order_items oi ON oi.order_id = o.id
    LEFT JOIN dishes d ON oi.dish_id = d.id
    WHERE o.id = ? GROUP BY o.id
  `, [id]);
  return rows[0];
};

exports.place = async (req, res) => {
  const { items, location, payment_method, total } = req.body;
  const userId = req.user.id;

  try {
    await db.query('START TRANSACTION');

    const [settings] = await db.query("SELECT `value` FROM settings WHERE `key` = 'business_open'");
    const isBusinessOpen = settings.length > 0 ? Number(settings[0].value) === 1 : true;
    if (!isBusinessOpen) throw new Error('The cafeteria is currently closed. Orders are not being accepted at this time.');

    for (const item of items) {
      const [dishRows] = await db.query('SELECT name, stock_quantity FROM dishes WHERE id = ?', [item.dish_id]);
      if (dishRows.length === 0) throw new Error(`Dish with ID ${item.dish_id} not found`);
      if (Number(dishRows[0].stock_quantity) < item.quantity) {
        throw new Error(`Not enough stock for "${dishRows[0].name}". Available: ${dishRows[0].stock_quantity}, Requested: ${item.quantity}`);
      }
    }

    let walletBalanceAfter = null;
    if (payment_method === 'wallet') {
      const [wallet] = await db.query('SELECT balance FROM wallet WHERE user_id = ?', [userId]);
      if (wallet.length === 0) throw new Error('Wallet not found');
      if (Number(wallet[0].balance) < total) throw new Error('Insufficient wallet balance');
      await db.query('UPDATE wallet SET balance = balance - ? WHERE user_id = ?', [total, userId]);
      walletBalanceAfter = Number(wallet[0].balance) - total;
    }

    const status = payment_method === 'wallet' ? 'paid' : 'pending';
    const [orderResult] = await db.query(
      'INSERT INTO orders (user_id, total, payment_method, location, status, delivered) VALUES (?, ?, ?, ?, ?, 0)',
      [userId, total, payment_method, location, status]
    );

    const orderId = orderResult.insertId;

    for (const item of items) {
      await db.query('INSERT INTO order_items (order_id, dish_id, quantity, price_at_time) VALUES (?, ?, ?, ?)', [orderId, item.dish_id, item.quantity, item.price_at_time]);
      await db.query('UPDATE dishes SET stock_quantity = stock_quantity - ? WHERE id = ?', [item.quantity, item.dish_id]);
    }

    await db.query('COMMIT');

    const io = req.app.get('io');
    if (io) {
      const newOrder = await getOrderWithDetails(orderId);
      io.emit('new-order', newOrder);
      io.emit('stock-updated', { updated: items.map(item => ({ dish_id: item.dish_id, quantity_reduced: item.quantity })) });
    }

    res.status(201).json({ message: 'Order placed successfully', orderId, status, walletBalanceAfter });
  } catch (err) {
    await db.query('ROLLBACK');
    console.error('Order creation error:', err.message);
    res.status(400).json({ message: err.message || 'Failed to place order' });
  }
};

exports.approvePayment = async (req, res) => {
  const { id } = req.params;

  try {
    await db.query('START TRANSACTION');

    const [result] = await db.query(
      'UPDATE orders SET status = "paid" WHERE id = ? AND status = "pending" AND payment_method = "bank_transfer"', [id]
    );

    if (result.affectedRows === 0) {
      await db.query('ROLLBACK');
      return res.status(400).json({ message: 'Order not found, already paid, or not bank transfer' });
    }

    await db.query('COMMIT');

    const io = req.app.get('io');
    if (io) {
      const updatedOrder = await getOrderWithDetails(id);
      io.emit('order-updated', updatedOrder);
    }

    res.status(200).json({ message: 'Payment approved successfully' });
  } catch (err) {
    await db.query('ROLLBACK');
    console.error('Approve payment error:', err.message);
    res.status(400).json({ message: err.message || 'Server error during approval' });
  }
};

exports.toggleDelivered = async (req, res) => {
  const { id } = req.params;
  const { delivered } = req.body;

  try {
    const [result] = await db.query('UPDATE orders SET delivered = ? WHERE id = ?', [delivered, id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const updatedOrder = await getOrderWithDetails(id);

    const io = req.app.get('io');
    if (io) io.emit('order-updated', updatedOrder || { id, delivered });

    res.status(200).json({ message: 'Delivery status updated' });
  } catch (err) {
    console.error('Update delivered error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getStaffOrders = async (req, res) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const [countResult] = await db.query('SELECT COUNT(*) as total FROM orders');
    const total = countResult[0].total;

    const [orders] = await db.query(`
      SELECT o.*, u.name AS student_name, u.matric,
        GROUP_CONCAT(CONCAT(d.name, ' (x', oi.quantity, ')') SEPARATOR ', ') AS items
      FROM orders o JOIN users u ON o.user_id = u.id
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN dishes d ON oi.dish_id = d.id
      GROUP BY o.id ORDER BY o.created_at DESC LIMIT ? OFFSET ?
    `, [parseInt(limit), offset]);

    res.json({ orders, total, page: parseInt(page), totalPages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    console.error('Get staff orders error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getMyOrders = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const [countResult] = await db.query('SELECT COUNT(*) as total FROM orders WHERE user_id = ?', [req.user.id]);
    const total = countResult[0].total;

    const [orders] = await db.query(`
      SELECT o.*, GROUP_CONCAT(CONCAT(d.name, ' (x', oi.quantity, ')') SEPARATOR ', ') AS items
      FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN dishes d ON oi.dish_id = d.id
      WHERE o.user_id = ? GROUP BY o.id ORDER BY o.created_at DESC LIMIT ? OFFSET ?
    `, [req.user.id, parseInt(limit), offset]);

    res.json({ orders, total, page: parseInt(page), totalPages: Math.ceil(total / parseInt(limit)) });
  } catch (err) {
    console.error('Get my orders error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getPendingOver24h = async (req, res) => {
  try {
    const [orders] = await db.query(`
      SELECT o.id, o.created_at, o.total, o.status, o.payment_method,
        TIMESTAMPDIFF(HOUR, o.created_at, NOW()) AS pending_duration_hours,
        GROUP_CONCAT(CONCAT(d.name, ' (x', oi.quantity, ')') SEPARATOR ', ') AS items
      FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN dishes d ON oi.dish_id = d.id
      WHERE o.user_id = ? AND o.status = 'pending' AND o.created_at < NOW() - INTERVAL 24 HOUR
      GROUP BY o.id ORDER BY o.created_at DESC
    `, [req.user.id]);
    res.json(orders);
  } catch (err) {
    console.error('Pending over 24h error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
