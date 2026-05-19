const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { auth, roleCheck } = require('../middleware/auth');

// Analytics Dashboard 
router.get('/report', auth, roleCheck('owner', 'admin'), async (req, res) => {
  try {
    const [[todayData]] = await db.query(`
      SELECT 
        COALESCE(SUM(total), 0) AS revenue,
        COUNT(*) AS orders
      FROM orders 
      WHERE DATE(created_at) = CURDATE()
    `);

    const [[weekData]] = await db.query(`
      SELECT 
        COALESCE(SUM(total), 0) AS revenue,
        COUNT(*) AS orders
      FROM orders 
      WHERE DATE(created_at) >= CURDATE() - INTERVAL 7 DAY
    `);

    const [topDishes] = await db.query(`
      SELECT d.name, COALESCE(SUM(oi.quantity * oi.price_at_time), 0) AS revenue
      FROM order_items oi
      JOIN dishes d ON oi.dish_id = d.id
      GROUP BY d.id, d.name
      ORDER BY revenue DESC
      LIMIT 5
    `);

    res.json({
      todayRevenue: Number(todayData.revenue),
      todayOrders: Number(todayData.orders),
      weekRevenue: Number(weekData.revenue),
      weekOrders: Number(weekData.orders),
      topDishes: topDishes.map(d => ({ name: d.name, revenue: Number(d.revenue) }))
    });
  } catch (err) {
    console.error('Analytics report error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Analytics Dashboard - Sales over time (last 30 days)
router.get('/sales', auth, roleCheck('owner', 'admin'), async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT 
        DATE(created_at) AS date,
        COALESCE(SUM(total), 0) AS revenue,
        COUNT(*) AS orders
      FROM orders 
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
      GROUP BY DATE(created_at)
      ORDER BY date
    `);

    const dateMap = {};
    for (const row of rows) {
      const d = row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date);
      dateMap[d] = { revenue: Number(row.revenue), orders: Number(row.orders) };
    }

    const labels = [];
    const revenue = [];
    const orders = [];

    for (let i = 29; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().slice(0, 10);
      const dayData = dateMap[dateStr] || { revenue: 0, orders: 0 };

      labels.push(dateStr);
      revenue.push(dayData.revenue);
      orders.push(dayData.orders);
    }

    res.json({ labels, revenue, orders });
  } catch (err) {
    console.error('Sales data error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Analytics Dashboard - Wallet top-ups (last 30 days)
router.get('/topups', auth, roleCheck('owner', 'admin'), async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT 
        DATE(created_at) AS date,
        COALESCE(SUM(amount), 0) AS total
      FROM wallet_transactions 
      WHERE type = 'topup' AND created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
      GROUP BY DATE(created_at)
      ORDER BY date
    `);

    const dateMap = {};
    for (const row of rows) {
      const d = row.date instanceof Date ? row.date.toISOString().slice(0, 10) : String(row.date);
      dateMap[d] = Number(row.total);
    }

    const labels = [];
    const amounts = [];

    for (let i = 29; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().slice(0, 10);

      labels.push(dateStr);
      amounts.push(dateMap[dateStr] || 0);
    }

    res.json({ labels, amounts });
  } catch (err) {
    console.error('Top-ups data error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Owner Dashboard - Key Stats
router.get('/owner-report', auth, roleCheck('owner', 'admin'), async (req, res) => {
  try {
    const [[total]] = await db.query('SELECT COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders FROM orders');
    const [[today]] = await db.query(`
      SELECT COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders 
      FROM orders 
      WHERE DATE(created_at) = CURDATE()
    `);
    const [[students]] = await db.query('SELECT COUNT(*) AS count FROM users WHERE role = "student"');

    res.json({
      totalRevenue: Number(total.revenue),
      totalOrders: Number(total.orders),
      activeStudents: Number(students.count),
      todayRevenue: Number(today.revenue),
      todayOrders: Number(today.orders)
    });
  } catch (err) {
    console.error('Owner report error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Owner Dashboard - Top Dishes
router.get('/owner-top-dishes', auth, roleCheck('owner', 'admin'), async (req, res) => {
  try {
    const [dishes] = await db.query(`
      SELECT d.name, 
             COUNT(oi.id) AS orders,
             COALESCE(SUM(oi.quantity * oi.price_at_time), 0) AS revenue
      FROM order_items oi
      JOIN dishes d ON oi.dish_id = d.id
      GROUP BY d.id, d.name
      ORDER BY revenue DESC
      LIMIT 5
    `);

    res.json(dishes.map(d => ({
      name: d.name,
      orders: Number(d.orders),
      revenue: Number(d.revenue)
    })));
  } catch (err) {
    console.error('Owner top dishes error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// Owner Dashboard - Recent Orders
router.get('/owner-recent', auth, roleCheck('owner', 'admin'), async (req, res) => {
  try {
    const [orders] = await db.query(`
      SELECT o.id, o.total, o.status, o.created_at,
             u.name AS student_name, u.matric
      FROM orders o
      JOIN users u ON o.user_id = u.id
      ORDER BY o.created_at DESC
      LIMIT 10
    `);

    res.json(orders);
  } catch (err) {
    console.error('Owner recent orders error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;