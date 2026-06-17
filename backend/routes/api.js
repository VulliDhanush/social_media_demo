import express from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs/promises';
import { db } from '../database.js';
import redis from '../redis-client.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.join(__dirname, '../uploads');

// Ensure uploads folder exists
try {
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
} catch (err) {
  // folder exists
}

const router = express.Router();

// Multer storage engine
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|gif|webp/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Only images are allowed (jpeg, jpg, png, gif, webp)'));
  }
});


// =========================================================================
// 1. USER PROFILES
// =========================================================================

// Get all users (to switch profiles in UI)
router.get('/users', async (req, res) => {
  try {
    const users = await db.users.find();
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get user profile by id
router.get('/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const user = await db.users.findOne({ id });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Also fetch user's posts
    const posts = await db.posts.find({ userId: id });
    // Sort posts reverse chronological
    const sortedPosts = posts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    res.json({ user, posts: sortedPosts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update user profile
router.put('/users/:id', upload.single('avatar'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, bio, banner } = req.body;
    
    const user = await db.users.findOne({ id });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const updatePayload = { name, bio };
    if (banner) updatePayload.banner = banner;
    if (req.file) {
      updatePayload.avatar = `/uploads/${req.file.filename}`;
    }

    const { doc } = await db.users.updateOne({ id }, { $set: updatePayload });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Follow/Unfollow a user
router.post('/users/:id/follow', async (req, res) => {
  try {
    const { id } = req.params; // user to follow
    const { followerId } = req.body; // active user

    if (!followerId) {
      return res.status(400).json({ error: 'followerId is required' });
    }

    if (id === followerId) {
      return res.status(400).json({ error: 'You cannot follow yourself' });
    }

    const userToFollow = await db.users.findOne({ id });
    const activeUser = await db.users.findOne({ id: followerId });

    if (!userToFollow || !activeUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isFollowing = activeUser.following.includes(id);

    if (isFollowing) {
      // Unfollow
      await db.users.updateOne({ id: followerId }, { $pull: { following: id } });
      await db.users.updateOne({ id }, { $pull: { followers: followerId } });
      res.json({ followed: false, message: 'Unfollowed user successfully' });
    } else {
      // Follow
      await db.users.updateOne({ id: followerId }, { $push: { following: id } });
      await db.users.updateOne({ id }, { $push: { followers: followerId } });

      // Create Notification
      const notification = await db.notifications.insertOne({
        recipientId: id,
        senderId: followerId,
        senderName: activeUser.name,
        senderAvatar: activeUser.avatar,
        type: 'follow',
        entityId: followerId,
        text: 'started following you.',
        isRead: false
      });

      // Publish notification to Redis Pub/Sub channel
      await redis.publish('social_notifications', notification);

      res.json({ followed: true, message: 'Followed user successfully', notification });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// =========================================================================
// 2. POSTS FEED
// =========================================================================

// Get feed posts (all posts sorted by date)
router.get('/posts', async (req, res) => {
  try {
    const posts = await db.posts.find();
    const sorted = posts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(sorted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create new post
router.post('/posts', upload.single('media'), async (req, res) => {
  try {
    const { userId, content, presetMediaUrl } = req.body;
    if (!userId || (!content && !req.file && !presetMediaUrl)) {
      return res.status(400).json({ error: 'userId and content/media are required' });
    }

    const user = await db.users.findOne({ id: userId });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    let mediaUrl = presetMediaUrl || '';
    if (req.file) {
      mediaUrl = `/uploads/${req.file.filename}`;
    }

    const newPost = await db.posts.insertOne({
      userId: user.id,
      username: user.username,
      userAvatar: user.avatar,
      content: content || '',
      mediaUrl,
      likes: [],
      commentsCount: 0
    });

    // Update user post count
    const posts = await db.posts.find({ userId: user.id });
    await db.users.updateOne({ id: user.id }, { $set: { postsCount: posts.length } });

    res.status(201).json(newPost);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Like/Unlike a post
router.post('/posts/:id/like', async (req, res) => {
  try {
    const { id } = req.params; // Post ID
    const { userId } = req.body; // Active user who likes

    if (!userId) {
      return res.status(400).json({ error: 'userId is required' });
    }

    const post = await db.posts.findOne({ id });
    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const isLiked = post.likes.includes(userId);
    const postOwner = await db.users.findOne({ id: post.userId });

    if (isLiked) {
      // Unlike
      await db.posts.updateOne({ id }, { $pull: { likes: userId } });
      const updatedPost = await db.posts.findOne({ id });
      
      // Update stats
      if (postOwner) {
        await db.users.updateOne({ id: postOwner.id }, { $set: { likesReceived: Math.max(0, (postOwner.likesReceived || 0) - 1) } });
      }

      res.json({ liked: false, post: updatedPost });
    } else {
      // Like
      await db.posts.updateOne({ id }, { $push: { likes: userId } });
      const updatedPost = await db.posts.findOne({ id });

      // Update stats
      if (postOwner) {
        await db.users.updateOne({ id: postOwner.id }, { $set: { likesReceived: (postOwner.likesReceived || 0) + 1 } });
      }

      const activeUser = await db.users.findOne({ id: userId });

      // Only notify if liking someone else's post
      let notification = null;
      if (post.userId !== userId) {
        notification = await db.notifications.insertOne({
          recipientId: post.userId,
          senderId: userId,
          senderName: activeUser ? activeUser.name : 'Someone',
          senderAvatar: activeUser ? activeUser.avatar : '',
          type: 'like',
          entityId: post.id,
          text: 'liked your post.',
          isRead: false
        });

        // Publish to Redis Pub/Sub
        await redis.publish('social_notifications', notification);
      }

      res.json({ liked: true, post: updatedPost, notification });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get post comments
router.get('/posts/:id/comments', async (req, res) => {
  try {
    const { id } = req.params; // Post ID
    const comments = await db.comments.find({ postId: id });
    const sorted = comments.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    res.json(sorted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Comment on a post
router.post('/posts/:id/comments', async (req, res) => {
  try {
    const { id } = req.params; // Post ID
    const { userId, content } = req.body;

    if (!userId || !content) {
      return res.status(400).json({ error: 'userId and content are required' });
    }

    const post = await db.posts.findOne({ id });
    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const activeUser = await db.users.findOne({ id: userId });
    if (!activeUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    const newComment = await db.comments.insertOne({
      postId: post.id,
      userId: activeUser.id,
      username: activeUser.username,
      userAvatar: activeUser.avatar,
      content
    });

    // Update comment count on post
    const comments = await db.comments.find({ postId: id });
    await db.posts.updateOne({ id }, { $set: { commentsCount: comments.length } });

    // Update stats on owner user
    const postOwner = await db.users.findOne({ id: post.userId });
    if (postOwner) {
      await db.users.updateOne({ id: postOwner.id }, { $set: { commentsCount: (postOwner.commentsCount || 0) + 1 } });
    }

    // Notify post owner if it's someone else
    let notification = null;
    if (post.userId !== userId) {
      notification = await db.notifications.insertOne({
        recipientId: post.userId,
        senderId: userId,
        senderName: activeUser.name,
        senderAvatar: activeUser.avatar,
        type: 'comment',
        entityId: post.id,
        text: `commented on your post: "${content.substring(0, 20)}${content.length > 20 ? '...' : ''}"`,
        isRead: false
      });

      // Publish to Redis Pub/Sub
      await redis.publish('social_notifications', notification);
    }

    res.status(201).json({ comment: newComment, notification });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// =========================================================================
// 3. MESSAGING (CHAT HISTORY)
// =========================================================================

// Get conversation message history
router.get('/messages', async (req, res) => {
  try {
    const { userA, userB } = req.query;
    if (!userA || !userB) {
      return res.status(400).json({ error: 'userA and userB query parameters are required' });
    }

    // Find all messages between userA and userB
    const messages = await db.messages.find();
    const convo = messages.filter(m => 
      (m.senderId === userA && m.receiverId === userB) ||
      (m.senderId === userB && m.receiverId === userA)
    );

    // Sort by date ascending
    const sorted = convo.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

    // Mark received messages as read
    for (const msg of sorted) {
      if (msg.receiverId === userA && !msg.isRead) {
        await db.messages.updateOne({ id: msg.id }, { $set: { isRead: true } });
      }
    }

    res.json(sorted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Upload media inside chat messaging
router.post('/messages/media', upload.single('media'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image uploaded' });
    }
    res.json({ mediaUrl: `/uploads/${req.file.filename}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// =========================================================================
// 4. NOTIFICATIONS
// =========================================================================

// Get notifications for user
router.get('/notifications/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const notifications = await db.notifications.find({ recipientId: userId });
    const sorted = notifications.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(sorted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mark notification as read
router.put('/notifications/:id/read', async (req, res) => {
  try {
    const { id } = req.params;
    const { doc } = await db.notifications.updateOne({ id }, { $set: { isRead: true } });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// =========================================================================
// 5. DATA ANALYTICS
// =========================================================================

router.get('/analytics', async (req, res) => {
  try {
    const analyticsHistory = await db.analytics.find();
    
    // Calculate live numbers
    const users = await db.users.find();
    const posts = await db.posts.find();
    const messages = await db.messages.find();
    
    // Total comments and likes across all posts
    let totalLikes = 0;
    let totalComments = 0;
    posts.forEach(p => {
      totalLikes += p.likes.length;
      totalComments += p.commentsCount;
    });

    // Sum active follower counts
    let totalFollowers = 0;
    users.forEach(u => {
      totalFollowers += u.followers.length;
    });

    const liveStats = {
      totalUsers: users.length,
      totalPosts: posts.length,
      totalMessages: messages.length,
      totalLikes,
      totalComments,
      totalFollows: totalFollowers / 2 // follows are double-linked
    };

    res.json({
      history: analyticsHistory,
      live: liveStats
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
