const db = require('../../config/db');

const fmt = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

exports.getReport = async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const [[todayData]] = await db.query(
      'SELECT COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders FROM orders WHERE DATE(created_at) = ?', [today]
    );

    const [[weekData]] = await db.query(
      'SELECT COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders FROM orders WHERE DATE(created_at) >= ?', [weekAgo]
    );

    const [topDishes] = await db.query(`
      SELECT d.name, COALESCE(SUM(oi.quantity * oi.price_at_time), 0) AS revenue
      FROM order_items oi JOIN dishes d ON oi.dish_id = d.id
      GROUP BY d.id, d.name ORDER BY revenue DESC LIMIT 5
    `);

    res.json({
      todayRevenue: Number(todayData.revenue), todayOrders: Number(todayData.orders),
      weekRevenue: Number(weekData.revenue), weekOrders: Number(weekData.orders),
      topDishes: topDishes.map(d => ({ name: d.name, revenue: Number(d.revenue) }))
    });
  } catch (err) {
    console.error('Analytics report error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getSales = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT DATE(created_at) AS date, COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders
      FROM orders WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
      GROUP BY DATE(created_at) ORDER BY date
    `);

    const labels = [], revenue = [], orders = [];

    for (let i = 29; i >= 0; i--) {
      const date = new Date(); date.setDate(date.getDate() - i);
      const dateStr = fmt(date);
      const dayData = rows.find(r => r.date instanceof Date ? fmt(r.date) === dateStr : r.date === dateStr) || { revenue: 0, orders: 0 };
      labels.push(dateStr);
      revenue.push(Number(dayData.revenue));
      orders.push(Number(dayData.orders));
    }

    res.json({ labels, revenue, orders });
  } catch (err) {
    console.error('Sales data error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getTopups = async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT DATE(created_at) AS date, COALESCE(SUM(amount), 0) AS total
      FROM wallet_transactions WHERE type = 'topup' AND created_at >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
      GROUP BY DATE(created_at) ORDER BY date
    `);

    const labels = [], amounts = [];

    for (let i = 29; i >= 0; i--) {
      const date = new Date(); date.setDate(date.getDate() - i);
      const dateStr = fmt(date);
      const dayData = rows.find(r => r.date instanceof Date ? fmt(r.date) === dateStr : r.date === dateStr) || { total: 0 };
      labels.push(dateStr);
      amounts.push(Number(dayData.total));
    }

    res.json({ labels, amounts });
  } catch (err) {
    console.error('Top-ups data error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getOwnerReport = async (req, res) => {
  try {
    const [[total]] = await db.query('SELECT COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders FROM orders');
    const [[today]] = await db.query('SELECT COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders FROM orders WHERE DATE(created_at) = CURDATE()');
    const [[students]] = await db.query('SELECT COUNT(*) AS count FROM users WHERE role = "student"');

    res.json({
      totalRevenue: Number(total.revenue), totalOrders: Number(total.orders),
      activeStudents: Number(students.count), todayRevenue: Number(today.revenue), todayOrders: Number(today.orders)
    });
  } catch (err) {
    console.error('Owner report error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getOwnerTopDishes = async (req, res) => {
  try {
    const [dishes] = await db.query(`
      SELECT d.name, COUNT(oi.id) AS orders, COALESCE(SUM(oi.quantity * oi.price_at_time), 0) AS revenue
      FROM order_items oi JOIN dishes d ON oi.dish_id = d.id
      GROUP BY d.id, d.name ORDER BY revenue DESC LIMIT 5
    `);

    res.json(dishes.map(d => ({ name: d.name, orders: Number(d.orders), revenue: Number(d.revenue) })));
  } catch (err) {
    console.error('Owner top dishes error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getOwnerRecent = async (req, res) => {
  try {
    const [orders] = await db.query(`
      SELECT o.id, o.total, o.status, o.created_at, u.name AS student_name, u.matric
      FROM orders o JOIN users u ON o.user_id = u.id
      ORDER BY o.created_at DESC LIMIT 10
    `);
    res.json(orders);
  } catch (err) {
    console.error('Owner recent orders error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
