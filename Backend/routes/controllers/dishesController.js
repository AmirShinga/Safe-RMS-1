const db = require('../../config/db');
const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'public/uploads/dishes/'),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname))
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = /jpeg|jpg|png|gif|webp/;
    if (allowed.test(path.extname(file.originalname).toLowerCase()) && allowed.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'));
    }
  }
});

exports.upload = upload.single('image');

const emitMenuUpdate = async (app) => {
  const io = app.get('io');
  if (!io) return;
  const [allDishes] = await db.query('SELECT * FROM dishes ORDER BY category, name');
  io.emit('menu-updated', allDishes);
};

exports.getAll = async (req, res) => {
  try {
    const { category } = req.query;
    let query = 'SELECT id, name, description, price, image_url, category, stock_quantity, low_stock_threshold FROM dishes';
    const values = [];

    if (category && ['munchies', 'drinks', 'meals', 'extras'].includes(category.toLowerCase())) {
      query += ' WHERE category = ?';
      values.push(category.toLowerCase());
    }

    query += ' ORDER BY category, name';

    const [dishes] = await db.query(query, values);
    res.json(dishes);
  } catch (err) {
    console.error('Get dishes error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.getByCategory = async (req, res) => {
  const { cat } = req.params;

  try {
    const [dishes] = await db.query(
      'SELECT id, name, description, price, image_url, category, stock_quantity, low_stock_threshold FROM dishes WHERE category = ? ORDER BY name',
      [cat.toLowerCase()]
    );
    res.json(dishes);
  } catch (err) {
    console.error('Get category dishes error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.create = async (req, res) => {
  const { name, description, price, category, stock_quantity = 0, low_stock_threshold = 10 } = req.body;
  const validCategories = ['munchies', 'drinks', 'meals', 'extras'];
  const dishCategory = validCategories.includes(category?.toLowerCase()) ? category.toLowerCase() : 'extras';
  const image_url = req.file ? `/uploads/dishes/${req.file.filename}` : null;

  try {
    const [result] = await db.query(
      'INSERT INTO dishes (name, description, price, image_url, category, stock_quantity, low_stock_threshold) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name.trim(), description?.trim() || null, Number(price), image_url, dishCategory, Number(stock_quantity), Number(low_stock_threshold)]
    );

    const [newDishRows] = await db.query('SELECT * FROM dishes WHERE id = ?', [result.insertId]);
    await emitMenuUpdate(req.app);

    res.status(201).json(newDishRows[0]);
  } catch (err) {
    console.error('Add dish error:', err);
    res.status(500).json({ message: 'Failed to add dish' });
  }
};

exports.update = async (req, res) => {
  const { id } = req.params;
  const { name, description, price, category, stock_quantity, low_stock_threshold } = req.body;

  try {
    let query = 'UPDATE dishes SET name = ?, description = ?, price = ?';
    const values = [name.trim(), description?.trim() || null, Number(price)];

    if (req.file) {
      query += ', image_url = ?';
      values.push(`/uploads/dishes/${req.file.filename}`);
    }

    if (category && ['munchies', 'drinks', 'meals', 'extras'].includes(category.toLowerCase())) {
      query += ', category = ?';
      values.push(category.toLowerCase());
    }

    if (stock_quantity !== undefined) { query += ', stock_quantity = ?'; values.push(Number(stock_quantity)); }
    if (low_stock_threshold !== undefined) { query += ', low_stock_threshold = ?'; values.push(Number(low_stock_threshold)); }

    query += ' WHERE id = ?';
    values.push(id);

    const [result] = await db.query(query, values);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Dish not found' });
    }

    const [updatedRows] = await db.query('SELECT * FROM dishes WHERE id = ?', [id]);
    await emitMenuUpdate(req.app);

    res.json(updatedRows[0]);
  } catch (err) {
    console.error('Update dish error:', err);
    res.status(500).json({ message: 'Failed to update dish' });
  }
};

exports.updateStock = async (req, res) => {
  const { id } = req.params;
  const { stock_quantity } = req.body;

  try {
    const [result] = await db.query('UPDATE dishes SET stock_quantity = ? WHERE id = ?', [stock_quantity, id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Dish not found' });
    }

    const io = req.app.get('io');
    if (io) io.emit('stock-updated', { id: parseInt(id), stock_quantity });

    res.json({ message: 'Stock updated successfully', stock_quantity });
  } catch (err) {
    console.error('Update stock error:', err);
    res.status(500).json({ message: 'Failed to update stock' });
  }
};

exports.remove = async (req, res) => {
  const { id } = req.params;

  try {
    const [result] = await db.query('DELETE FROM dishes WHERE id = ?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Dish not found' });
    }

    await emitMenuUpdate(req.app);
    res.json({ message: 'Dish deleted successfully' });
  } catch (err) {
    console.error('Delete dish error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
