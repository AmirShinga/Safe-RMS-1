const db = require('../../config/db');

exports.getBusinessStatus = async (req, res) => {
  try {
    const [rows] = await db.query("SELECT `value` FROM settings WHERE `key` = 'business_open'");
    const isOpen = rows.length > 0 ? Number(rows[0].value) === 1 : true;
    res.json({ business_open: isOpen });
  } catch (err) {
    console.error('Business status error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

exports.toggleBusiness = async (req, res) => {
  const { open } = req.body;

  try {
    await db.query(
      "INSERT INTO settings (`key`, `value`) VALUES ('business_open', ?) ON DUPLICATE KEY UPDATE `value` = ?",
      [open ? 1 : 0, open ? 1 : 0]
    );

    const io = req.app.get('io');
    if (io) io.emit('business-status-updated', { business_open: open });

    res.json({ message: `Business ${open ? 'opened' : 'closed'} successfully`, business_open: open });
  } catch (err) {
    console.error('Business toggle error:', err);
    res.status(500).json({ message: 'Failed to update status' });
  }
};
