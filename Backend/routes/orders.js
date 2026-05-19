const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { auth, roleCheck } = require('../middleware/auth');

// Place order
router.post('/', auth, async (req, res) => {
  const { items, location, payment_method, total } = req.body;
  const userId = req.user.id;

  if (!items || !Array.isArray(items) || items.length === 0 || !location || !payment_method || !total) {
    return res.status(400).json({ message: 'Invalid order data: items array, location, payment_method, and total are required' });
  }

  try {
    await db.query('START TRANSACTION');

    // 1. Check if business is open
    const [settings] = await db.query(
      "SELECT `value` FROM settings WHERE `key` = 'business_open'"
    );

    const isBusinessOpen = settings.length > 0 ? Number(settings[0].value) === 1 : true;

    if (!isBusinessOpen) {
      throw new Error('The cafeteria is currently closed. Orders are not being accepted at this time.');
    }

    let walletBalanceAfter = null;

    // 2. Validate stock for ALL items
    for (const item of items) {
      const [dishRows] = await db.query(
        'SELECT name, stock_quantity FROM dishes WHERE id = ?',
        [item.dish_id]
      );

      if (dishRows.length === 0) {
        throw new Error(`Dish with ID ${item.dish_id} not found`);
      }

      const dish = dishRows[0];
      const currentStock = Number(dish.stock_quantity);

      if (currentStock < item.quantity) {
        throw new Error(`Not enough stock for "${dish.name}". Available: ${currentStock}, Requested: ${item.quantity}`);
      }
    }

    // 3. Wallet payment: check & deduct
    if (payment_method === 'wallet') {
      const [wallet] = await db.query('SELECT balance FROM wallet WHERE user_id = ?', [userId]);
      if (wallet.length === 0) throw new Error('Wallet not found');
      const balance = Number(wallet[0].balance);

      if (balance < total) {
        throw new Error('Insufficient wallet balance');
      }

      await db.query('UPDATE wallet SET balance = balance - ? WHERE user_id = ?', [total, userId]);
      walletBalanceAfter = balance - total;
    }

    // 4. Create order
    const status = payment_method === 'wallet' ? 'paid' : 'pending';
    const [orderResult] = await db.query(
      'INSERT INTO orders (user_id, total, payment_method, location, status, delivered) VALUES (?, ?, ?, ?, ?, 0)',
      [userId, total, payment_method, location, status]
    );

    const orderId = orderResult.insertId;

    // 5. Insert order items + reduce stock
    for (const item of items) {
      await db.query(
        'INSERT INTO order_items (order_id, dish_id, quantity, price_at_time) VALUES (?, ?, ?, ?)',
        [orderId, item.dish_id, item.quantity, item.price_at_time]
      );

      await db.query(
        'UPDATE dishes SET stock_quantity = stock_quantity - ? WHERE id = ?',
        [item.quantity, item.dish_id]
      );
    }

    await db.query('COMMIT');

    // 6. Emit real-time updates
    const io = req.app.get('io');
    if (io) {
      const [newOrderRows] = await db.query(`
        SELECT 
          o.*,
          u.name AS student_name,
          u.matric,
          GROUP_CONCAT(CONCAT(d.name, ' (x', oi.quantity, ')') SEPARATOR ', ') AS items
        FROM orders o
        JOIN users u ON o.user_id = u.id
        LEFT JOIN order_items oi ON oi.order_id = o.id
        LEFT JOIN dishes d ON oi.dish_id = d.id
        WHERE o.id = ?
        GROUP BY o.id
      `, [orderId]);

      io.emit('new-order', newOrderRows[0]);
      console.log(`Emitted 'new-order' for order #${orderId}`);

      io.emit('stock-updated', {
        updated: items.map(item => ({
          dish_id: item.dish_id,
          quantity_reduced: item.quantity
        }))
      });
      console.log(`Emitted 'stock-updated' after order #${orderId}`);
    }

    res.status(201).json({
      message: 'Order placed successfully',
      orderId,
      status,
      walletBalanceAfter
    });
  } catch (err) {
    await db.query('ROLLBACK');
    console.error('Order creation error:', err.message);
    res.status(400).json({ message: err.message || 'Failed to place order' });
  }
});

// Approve payment (bank transfer only)
router.patch('/:id/approve', auth, roleCheck('staff', 'admin'), async (req, res) => {
  const { id } = req.params;

  try {
    await db.query('START TRANSACTION');

    const [items] = await db.query(
      'SELECT dish_id, quantity FROM order_items WHERE order_id = ?',
      [id]
    );

    for (const item of items) {
      const [dish] = await db.query(
        'SELECT name, stock_quantity FROM dishes WHERE id = ?',
        [item.dish_id]
      );

      if (dish.length === 0 || dish[0].stock_quantity < item.quantity) {
        throw new Error(`Insufficient stock for dish ID ${item.dish_id}`);
      }
    }

    for (const item of items) {
      await db.query(
        'UPDATE dishes SET stock_quantity = stock_quantity - ? WHERE id = ?',
        [item.quantity, item.dish_id]
      );
    }

    const [result] = await db.query(
      'UPDATE orders SET status = "paid" WHERE id = ? AND status = "pending" AND payment_method = "bank_transfer"',
      [id]
    );

    if (result.affectedRows === 0) {
      await db.query('ROLLBACK');
      return res.status(400).json({ message: 'Order not found, already paid, or not bank transfer' });
    }

    await db.query('COMMIT');

    const io = req.app.get('io');
    if (io) {
      const [updatedOrder] = await db.query(`
        SELECT 
          o.*,
          u.name AS student_name,
          u.matric,
          GROUP_CONCAT(CONCAT(d.name, ' (x', oi.quantity, ')') SEPARATOR ', ') AS items
        FROM orders o
        JOIN users u ON o.user_id = u.id
        LEFT JOIN order_items oi ON oi.order_id = o.id
        LEFT JOIN dishes d ON oi.dish_id = d.id
        WHERE o.id = ?
        GROUP BY o.id
      `, [id]);

      io.emit('order-updated', updatedOrder[0]);
      io.emit('stock-updated', {
        updated: items.map(i => ({ dish_id: i.dish_id, quantity_reduced: i.quantity }))
      });
      console.log(`Emitted updates after approving order #${id}`);
    }

    res.status(200).json({ message: 'Payment approved & stock reduced' });
  } catch (err) {
    await db.query('ROLLBACK');
    console.error('Approve payment error:', err.message);
    res.status(400).json({ message: err.message || 'Server error during approval' });
  }
});

// Toggle delivered status
router.patch('/:id/delivered', auth, roleCheck('staff', 'admin'), async (req, res) => {
  const { id } = req.params;
  const { delivered } = req.body;

  if (![0, 1].includes(delivered)) {
    return res.status(400).json({ message: 'Delivered must be 0 or 1' });
  }

  try {
    const [result] = await db.query(
      'UPDATE orders SET delivered = ? WHERE id = ?',
      [delivered, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const [rows] = await db.query(`
      SELECT 
        o.*,
        u.name AS student_name,
        u.matric,
        GROUP_CONCAT(CONCAT(d.name, ' (x', oi.quantity, ')') SEPARATOR ', ') AS items
      FROM orders o
      JOIN users u ON o.user_id = u.id
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN dishes d ON oi.dish_id = d.id
      WHERE o.id = ?
      GROUP BY o.id
    `, [id]);

    const updatedOrder = rows[0] || { id, delivered };

    const io = req.app.get('io');
    if (io) {
      io.emit('order-updated', updatedOrder);
      console.log(`Emitted 'order-updated' for delivered change on order #${id}`);
    }

    res.status(200).json({ message: 'Delivery status updated' });
  } catch (err) {
    console.error('Update delivered error:', err.message);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get all orders for staff
router.get('/staff', auth, roleCheck('staff', 'admin'), async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;

    const [countResult] = await db.query('SELECT COUNT(*) as total FROM orders');
    const total = countResult[0].total;

    const [orders] = await db.query(`
      SELECT 
        o.*,
        u.name AS student_name,
        u.matric,
        GROUP_CONCAT(CONCAT(d.name, ' (x', oi.quantity, ')') SEPARATOR ', ') AS items
      FROM orders o
      JOIN users u ON o.user_id = u.id
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN dishes d ON oi.dish_id = d.id
      GROUP BY o.id
      ORDER BY o.created_at DESC
      LIMIT ? OFFSET ?
    `, [limit, offset]);

    res.json({ orders, total, page, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    console.error('Get staff orders error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get pending orders over 24h for student
router.get('/pending-over-24h', auth, async (req, res) => {
  try {
    const [orders] = await db.query(`
      SELECT o.id, o.created_at, o.total, o.status, o.payment_method,
        TIMESTAMPDIFF(HOUR, o.created_at, NOW()) AS pending_duration_hours,
        GROUP_CONCAT(CONCAT(d.name, ' (x', oi.quantity, ')') SEPARATOR ', ') AS items
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN dishes d ON oi.dish_id = d.id
      WHERE o.user_id = ? AND o.status = 'pending' AND o.created_at < NOW() - INTERVAL 24 HOUR
      GROUP BY o.id ORDER BY o.created_at DESC
    `, [req.user.id]);
    res.json(orders);
  } catch (err) {
    console.error('Pending over 24h error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Get student's own orders
router.get('/my', auth, async (req, res) => {
  try {
    const [orders] = await db.query(`
      SELECT 
        o.*,
        GROUP_CONCAT(CONCAT(d.name, ' (x', oi.quantity, ')') SEPARATOR ', ') AS items
      FROM orders o
      LEFT JOIN order_items oi ON oi.order_id = o.id
      LEFT JOIN dishes d ON oi.dish_id = d.id
      WHERE o.user_id = ?
      GROUP BY o.id
      ORDER BY o.created_at DESC
    `, [req.user.id]);
    res.json(orders);
  } catch (err) {
    console.error('Get my orders error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;