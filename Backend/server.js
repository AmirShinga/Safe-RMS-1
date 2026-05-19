const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./config/db');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const PORT = process.env.PORT || 5000;

// Create HTTP server and attach Socket.io
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (!origin || 
          origin.startsWith('http://localhost') || 
          origin.startsWith('http://127.0.0.1') || 
          origin.startsWith('http://192.168.') ||
          origin.startsWith('http://10.')) {
        return callback(null, true);
      }
      console.warn(`Socket CORS blocked for origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    },
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingInterval: 25000,    // Send ping every 25 seconds
  pingTimeout: 20000,     // Client must respond within 20s or disconnect
});

// Make io available to routes
app.set('io', io);

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log(`New client connected: ${socket.id}`);

  // User joins their private room
  socket.on('join-user-room', (userId) => {
    socket.join(`user-${userId}`);
    console.log(`User ${userId} joined room user-${userId}`);
  });

  // Leave room
  socket.on('leave-user-room', (userId) => {
    socket.leave(`user-${userId}`);
    console.log(`User ${userId} left room user-${userId}`);
  });

  // Heartbeat (client pings → server responds pong)
  socket.on('ping', () => {
    socket.emit('pong');
  });

  socket.on('disconnect', (reason) => {
    console.log(`Client disconnected: ${reason}`);
  });

  socket.on('error', (err) => {
    console.error('Socket error:', err.message);
  });
});

// Express CORS (same policy as Socket.io for consistency)
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || 
        origin.startsWith('http://localhost') || 
        origin.startsWith('http://127.0.0.1') || 
        origin.startsWith('http://192.168.') ||
        origin.startsWith('http://10.')) {
      return callback(null, true);
    }
    console.warn(`Express CORS blocked for origin: ${origin}`);
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-auth-token', 'Accept', 'Origin', 'X-Requested-With'],
  exposedHeaders: ['x-auth-token'],
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve uploaded images
app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/dishes', require('./routes/dishes'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/wallet', require('./routes/wallet'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/feedback', require('./routes/feedback'));

// Test route
app.get('/api/test', (req, res) => {
  res.json({ message: 'RestaurantHub backend is running!' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err.stack || err);

  if (err.message.includes('Only image files')) {
    return res.status(400).json({ message: err.message });
  }
  if (err.message.includes('File too large')) {
    return res.status(400).json({ message: 'File too large (max 5MB)' });
  }

  res.status(500).json({ message: 'Internal server error' });
});

// Start server
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  const ip = require('os').networkInterfaces()['Wi-Fi']?.[1]?.address || 'your-ip';
  console.log(`Network access: http://${ip}:${PORT}`);
});

// Database connection test
db.query('SELECT 1')
  .then(() => console.log('Database connected successfully'))
  .catch(err => {
    console.error('Database connection failed:', err);
    process.exit(1);
  });