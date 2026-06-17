import express from 'express';
import cors from 'cors';
import path from 'path';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { fileURLToPath } from 'url';
import { seedDatabase, db } from './database.js';
import redis from './redis-client.js';
import apiRouter from './routes/api.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendBuildPath = path.join(__dirname, '../frontend/dist');
const uploadsPath = path.join(__dirname, 'uploads');

const app = express();
const httpServer = createServer(app);

// Configure Socket.IO with CORS
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT']
  }
});

const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Log incoming API requests
app.use((req, res, next) => {
  if (!req.url.startsWith('/uploads')) {
    console.log(`\x1b[34m[${req.method}]\x1b[0m ${req.url}`);
  }
  next();
});

// Seed database on server startup
try {
  await seedDatabase();
} catch (err) {
  console.error('Database seeding failed:', err);
}

// Serve uploaded images statically
app.use('/uploads', express.static(uploadsPath));

// API routing
app.use('/api', apiRouter);

// Serve static assets from frontend build
app.use(express.static(frontendBuildPath));


// =========================================================================
// REDIS PUB/SUB INTEGRATION
// =========================================================================

// Track active socket connections by userId
const userSockets = new Map();

// 1. Subscribe to Redis Notifications channel
redis.subscribe('social_notifications', (notification) => {
  console.log(`\x1b[32m[Redis SUB Handler]\x1b[0m Received notification for user ${notification.recipientId}`);
  
  // Deliver notification via WebSockets if user is online
  const recipientSocketId = userSockets.get(notification.recipientId);
  if (recipientSocketId) {
    io.to(recipientSocketId).emit('notification_received', notification);
    console.log(`\x1b[32m[WebSocket Push]\x1b[0m Pushed notification in real-time to socket: ${recipientSocketId}`);
  } else {
    console.log(`\x1b[33m[WebSocket Push]\x1b[0m Recipient user ${notification.recipientId} is offline. Saved in MongoDB.`);
  }
});

// 2. Subscribe to Redis Chat Messages channel
redis.subscribe('social_messages', (message) => {
  console.log(`\x1b[32m[Redis SUB Handler]\x1b[0m Received chat message from ${message.senderId} to ${message.receiverId}`);
  
  // Forward to recipient
  const recipientSocketId = userSockets.get(message.receiverId);
  if (recipientSocketId) {
    io.to(recipientSocketId).emit('message_received', message);
    console.log(`\x1b[32m[WebSocket Push]\x1b[0m Forwarded message in real-time to socket: ${recipientSocketId}`);
  }

  // Also push back to sender socket (to sync across multiple tabs/devices)
  const senderSocketId = userSockets.get(message.senderId);
  if (senderSocketId) {
    io.to(senderSocketId).emit('message_sent_ack', message);
  }
});


// =========================================================================
// WEBSOCKET (SOCKET.IO) HANDLERS
// =========================================================================

io.on('connection', (socket) => {
  console.log(`\x1b[34m[WebSocket Connect]\x1b[0m Socket connected: ${socket.id}`);

  // User authenticates/identifies their WebSocket session
  socket.on('register_user', async (userId) => {
    if (!userId) return;
    
    userSockets.set(userId, socket.id);
    socket.userId = userId;
    
    console.log(`\x1b[34m[WebSocket Register]\x1b[0m User "${userId}" registered on socket: ${socket.id}`);
    
    // Broadcast list of currently online user IDs
    io.emit('online_users', Array.from(userSockets.keys()));
    
    // Check if there are unread messages/notifications in Redis Cache or DB
    const notifications = await db.notifications.find({ recipientId: userId, isRead: false });
    if (notifications.length > 0) {
      socket.emit('unread_notifications_count', notifications.length);
    }
  });

  // Client sending a chat message
  socket.on('send_message', async (messageData) => {
    const { senderId, receiverId, content, mediaUrl } = messageData;
    if (!senderId || !receiverId || (!content && !mediaUrl)) return;

    try {
      // Save message to Mock MongoDB
      const savedMsg = await db.messages.insertOne({
        senderId,
        receiverId,
        content: content || '',
        mediaUrl: mediaUrl || '',
        isRead: false
      });

      // Publish chat message payload to Redis Pub/Sub
      await redis.publish('social_messages', savedMsg);

      // Create a push notification for direct message (in-app alert)
      const sender = await db.users.findOne({ id: senderId });
      
      const notification = await db.notifications.insertOne({
        recipientId: receiverId,
        senderId,
        senderName: sender ? sender.name : 'Someone',
        senderAvatar: sender ? sender.avatar : '',
        type: 'message',
        entityId: savedMsg.id,
        text: `sent you a message: "${content.substring(0, 15)}${content.length > 15 ? '...' : ''}"`,
        isRead: false
      });

      // Publish notification to Redis Pub/Sub channel
      await redis.publish('social_notifications', notification);

    } catch (err) {
      console.error('Error handling send_message socket event:', err);
    }
  });

  // Handle Typing indicator status
  socket.on('typing_status', (data) => {
    const { senderId, receiverId, isTyping } = data;
    const recipientSocketId = userSockets.get(receiverId);
    if (recipientSocketId) {
      io.to(recipientSocketId).emit('typing_status_received', { senderId, isTyping });
    }
  });

  // Disconnection handler
  socket.on('disconnect', () => {
    console.log(`\x1b[34m[WebSocket Disconnect]\x1b[0m Socket disconnected: ${socket.id}`);
    
    if (socket.userId && userSockets.get(socket.userId) === socket.id) {
      userSockets.delete(socket.userId);
      console.log(`\x1b[34m[WebSocket Register]\x1b[0m User "${socket.userId}" went offline`);
      // Update online list to all clients
      io.emit('online_users', Array.from(userSockets.keys()));
    }
  });
});


// Catch-all route to serve the built frontend App
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(frontendBuildPath, 'index.html'));
});

// Start HTTP Server
httpServer.listen(PORT, () => {
  console.log(`\n\x1b[32;1m🚀 Social Media Dashboard backend running on http://localhost:${PORT}\x1b[0m`);
  console.log(`\x1b[35m[Info]\x1b[0m Simulated MongoDB running in: ./backend/data/`);
  console.log(`\x1b[35m[Info]\x1b[0m Simulated Redis Pub/Sub listening on notifications and messaging channels\n`);
});
