import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');

// Ensure data directory exists
try {
  await fs.mkdir(DATA_DIR, { recursive: true });
} catch (err) {
  // Directory exists or error
}

class Collection {
  constructor(name) {
    this.name = name;
    this.filePath = path.join(DATA_DIR, `${name}.json`);
    this.cache = null;
  }

  async _load() {
    if (this.cache) return this.cache;
    try {
      const data = await fs.readFile(this.filePath, 'utf-8');
      this.cache = JSON.parse(data);
    } catch (err) {
      this.cache = [];
      await this._save();
    }
    return this.cache;
  }

  async _save() {
    await fs.writeFile(this.filePath, JSON.stringify(this.cache || [], null, 2), 'utf-8');
  }

  // Matches query filter (advanced queries like array check, or simple equality)
  _match(item, query) {
    if (!query) return true;
    for (const key in query) {
      const queryVal = query[key];
      const itemVal = item[key];
      
      if (queryVal && typeof queryVal === 'object' && !Array.isArray(queryVal)) {
        // Handle MongoDB operators like $in, $or, etc. if needed
        if (queryVal.$in) {
          if (!Array.isArray(queryVal.$in)) return false;
          if (Array.isArray(itemVal)) {
            if (!itemVal.some(val => queryVal.$in.includes(val))) return false;
          } else {
            if (!queryVal.$in.includes(itemVal)) return false;
          }
          continue;
        }
      }
      
      if (Array.isArray(itemVal) && !Array.isArray(queryVal)) {
        // If query is target element in an array
        if (!itemVal.includes(queryVal)) return false;
      } else if (itemVal !== queryVal) {
        return false;
      }
    }
    return true;
  }

  async find(query = {}) {
    const items = await this._load();
    const results = items.filter(item => this._match(item, query));
    
    // Log MongoDB Shell Equivalent
    console.log(`\x1b[36m[MongoDB Query]\x1b[0m db.${this.name}.find(${JSON.stringify(query)}) -> Found ${results.length} docs`);
    return results;
  }

  async findOne(query = {}) {
    const items = await this._load();
    const result = items.find(item => this._match(item, query)) || null;
    
    // Log MongoDB Shell Equivalent
    console.log(`\x1b[36m[MongoDB Query]\x1b[0m db.${this.name}.findOne(${JSON.stringify(query)}) -> ${result ? 'Found' : 'Not Found'}`);
    return result;
  }

  async insertOne(doc) {
    const items = await this._load();
    const newDoc = {
      _id: Math.random().toString(36).substring(2, 11),
      id: Math.random().toString(36).substring(2, 11),
      createdAt: new Date().toISOString(),
      ...doc
    };
    items.push(newDoc);
    await this._save();

    console.log(`\x1b[32m[MongoDB Write]\x1b[0m db.${this.name}.insertOne(${JSON.stringify(doc)})`);
    return newDoc;
  }

  async updateOne(query = {}, update = {}) {
    const items = await this._load();
    const index = items.findIndex(item => this._match(item, query));
    if (index === -1) {
      console.log(`\x1b[33m[MongoDB Update]\x1b[0m db.${this.name}.updateOne(${JSON.stringify(query)}, ${JSON.stringify(update)}) -> Modified 0 docs (Not Found)`);
      return { matchedCount: 0, modifiedCount: 0 };
    }

    const current = items[index];
    const updatePayload = update.$set || update;
    
    // Support MongoDB array push/pull updates if specified
    let updatedItem = { ...current };
    if (update.$push) {
      for (const field in update.$push) {
        if (!Array.isArray(updatedItem[field])) {
          updatedItem[field] = [];
        }
        updatedItem[field].push(update.$push[field]);
      }
    }
    
    if (update.$pull) {
      for (const field in update.$pull) {
        if (Array.isArray(updatedItem[field])) {
          const pullVal = update.$pull[field];
          updatedItem[field] = updatedItem[field].filter(val => val !== pullVal);
        }
      }
    }
    
    // Apply normal merge
    updatedItem = {
      ...updatedItem,
      ...updatePayload,
      updatedAt: new Date().toISOString()
    };
    
    items[index] = updatedItem;
    await this._save();
    
    console.log(`\x1b[32m[MongoDB Write]\x1b[0m db.${this.name}.updateOne(${JSON.stringify(query)}) -> Modified 1 doc`);
    return { matchedCount: 1, modifiedCount: 1, doc: updatedItem };
  }

  async deleteOne(query = {}) {
    const items = await this._load();
    const index = items.findIndex(item => this._match(item, query));
    if (index === -1) {
      console.log(`\x1b[33m[MongoDB Delete]\x1b[0m db.${this.name}.deleteOne(${JSON.stringify(query)}) -> Deleted 0 docs`);
      return { deletedCount: 0 };
    }
    
    items.splice(index, 1);
    await this._save();
    
    console.log(`\x1b[31m[MongoDB Write]\x1b[0m db.${this.name}.deleteOne(${JSON.stringify(query)}) -> Deleted 1 doc`);
    return { deletedCount: 1 };
  }
}

export const db = {
  users: new Collection('users'),
  posts: new Collection('posts'),
  comments: new Collection('comments'),
  messages: new Collection('messages'),
  notifications: new Collection('notifications'),
  analytics: new Collection('analytics')
};

export async function seedDatabase() {
  const users = await db.users.find();
  if (users.length > 0) return; // DB already seeded

  console.log('\x1b[35m[Database Seeding]\x1b[0m Seeding social media data...');

  // 1. Create Default Users
  const user1 = await db.users.insertOne({
    username: 'dhanush',
    name: 'Dhanush Kumar',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    banner: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80',
    bio: 'Product Manager | Building high-performance workspaces and social experiences.',
    followers: [],
    following: [],
    postsCount: 2,
    likesReceived: 12,
    commentsCount: 3
  });

  const user2 = await db.users.insertOne({
    username: 'priya_design',
    name: 'Priya Sharma',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
    banner: 'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=800&auto=format&fit=crop&q=80',
    bio: 'UI/UX Designer | Glassmorphism fanatic | Creating beautiful digital interfaces.',
    followers: [],
    following: [],
    postsCount: 2,
    likesReceived: 28,
    commentsCount: 6
  });

  const user3 = await db.users.insertOne({
    username: 'arjun_codes',
    name: 'Arjun Patel',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    banner: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800&auto=format&fit=crop&q=80',
    bio: 'Lead Developer | MERN Stack | Loving React 19, Socket.IO and Redis Pub/Sub!',
    followers: [],
    following: [],
    postsCount: 1,
    likesReceived: 15,
    commentsCount: 4
  });

  const user4 = await db.users.insertOne({
    username: 'kabir_qa',
    name: 'Kabir Mehta',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
    banner: 'https://images.unsplash.com/photo-1557683316-973673baf926?w=800&auto=format&fit=crop&q=80',
    bio: 'QA Engineer | Testing everything, breaking code, ensuring flawless user experience.',
    followers: [],
    following: [],
    postsCount: 1,
    likesReceived: 5,
    commentsCount: 1
  });

  // Setup mutual follows
  // Dhanush follows Priya and Arjun
  await db.users.updateOne({ id: user1.id }, { $set: { following: [user2.id, user3.id] } });
  await db.users.updateOne({ id: user2.id }, { $set: { followers: [user1.id] } });
  await db.users.updateOne({ id: user3.id }, { $set: { followers: [user1.id] } });

  // Priya follows Dhanush and Arjun
  await db.users.updateOne({ id: user2.id }, { $set: { following: [user1.id, user3.id] } });
  await db.users.updateOne({ id: user1.id }, { $set: { followers: [user2.id] } });
  await db.users.updateOne({ id: user3.id }, { $push: { followers: user2.id } });

  // Arjun follows Dhanush and Priya
  await db.users.updateOne({ id: user3.id }, { $set: { following: [user1.id, user2.id] } });
  await db.users.updateOne({ id: user1.id }, { $push: { followers: user3.id } });
  await db.users.updateOne({ id: user2.id }, { $push: { followers: user3.id } });

  // 2. Create Initial Posts
  const post1 = await db.posts.insertOne({
    userId: user2.id,
    username: user2.username,
    userAvatar: user2.avatar,
    content: 'Just designed this beautiful Glassmorphic dashboard mockup! What do you guys think? ✨🎨 #design #glassmorphism #uiux',
    mediaUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=600&auto=format&fit=crop&q=80',
    likes: [user1.id, user3.id],
    commentsCount: 2
  });

  const post2 = await db.posts.insertOne({
    userId: user3.id,
    username: user3.username,
    userAvatar: user3.avatar,
    content: 'Socket.IO + Redis makes real-time pub/sub notifications so simple. Perfect choice for scaling WebSocket servers! 🚀💻',
    mediaUrl: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=600&auto=format&fit=crop&q=80',
    likes: [user1.id, user2.id, user4.id],
    commentsCount: 2
  });

  const post3 = await db.posts.insertOne({
    userId: user1.id,
    username: user1.username,
    userAvatar: user1.avatar,
    content: 'Kicking off the new sprint. We are adding Redis-backed real-time notifications to the client dashboard this week!',
    mediaUrl: '',
    likes: [user2.id, user3.id],
    commentsCount: 1
  });

  const post4 = await db.posts.insertOne({
    userId: user4.id,
    username: user4.username,
    userAvatar: user4.avatar,
    content: 'Writing automated integration tests for real-time WebSocket messaging channels today. Code coverage looking solid.',
    mediaUrl: '',
    likes: [user3.id],
    commentsCount: 0
  });

  // 3. Create Comments
  await db.comments.insertOne({
    postId: post1.id,
    userId: user1.id,
    username: user1.username,
    userAvatar: user1.avatar,
    content: 'Absolutely stunning! The blur effect and the HSL-tailored border stroke look top-notch.'
  });

  await db.comments.insertOne({
    postId: post1.id,
    userId: user3.id,
    username: user3.username,
    userAvatar: user3.avatar,
    content: 'Looks awesome Priya. Let us implement this design in the frontend today.'
  });

  await db.comments.insertOne({
    postId: post2.id,
    userId: user1.id,
    username: user1.username,
    userAvatar: user1.avatar,
    content: 'Agreed. Using a pub/sub layer prevents locking socket states to a single Node instance.'
  });

  await db.comments.insertOne({
    postId: post2.id,
    userId: user2.id,
    username: user2.username,
    userAvatar: user2.avatar,
    content: 'Can you show me how Redis caching keeps track of online user sets?'
  });

  await db.comments.insertOne({
    postId: post3.id,
    userId: user2.id,
    username: user2.username,
    userAvatar: user2.avatar,
    content: 'Excited! Let me know when the backend routes are deployed.'
  });

  // 4. Create Messages
  // Conversation between Dhanush (user1) and Priya (user2)
  await db.messages.insertOne({
    senderId: user1.id,
    receiverId: user2.id,
    content: 'Hey Priya, do you have the updated assets for the analytics dashboard?',
    isRead: true
  });

  await db.messages.insertOne({
    senderId: user2.id,
    receiverId: user1.id,
    content: 'Yes! Just uploaded the final SVG definitions. Sending you the UI screenshot as well.',
    mediaUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=600&auto=format&fit=crop&q=80',
    isRead: true
  });

  await db.messages.insertOne({
    senderId: user1.id,
    receiverId: user2.id,
    content: 'Wow, that looks extremely clean. I will coordinate with Arjun to start hooking up the APIs.',
    isRead: false
  });

  // Conversation between Dhanush (user1) and Arjun (user3)
  await db.messages.insertOne({
    senderId: user3.id,
    receiverId: user1.id,
    content: 'Dhanush, the local Redis mock client is set up and logging transactions beautifully. Ready to wire the messaging channels.',
    isRead: true
  });

  await db.messages.insertOne({
    senderId: user1.id,
    receiverId: user3.id,
    content: 'Perfect. Let us push the chat client update by afternoon.',
    isRead: true
  });

  // 5. Create Initial Notifications
  await db.notifications.insertOne({
    recipientId: user2.id,
    senderId: user1.id,
    senderName: user1.name,
    senderAvatar: user1.avatar,
    type: 'like',
    entityId: post1.id,
    text: 'liked your post.',
    isRead: false
  });

  await db.notifications.insertOne({
    recipientId: user2.id,
    senderId: user3.id,
    senderName: user3.name,
    senderAvatar: user3.avatar,
    type: 'comment',
    entityId: post1.id,
    text: 'commented on your post: "Looks awesome Priya. Let\'s..."',
    isRead: false
  });

  await db.notifications.insertOne({
    recipientId: user1.id,
    senderId: user2.id,
    senderName: user2.name,
    senderAvatar: user2.avatar,
    type: 'follow',
    entityId: user1.id,
    text: 'started following you.',
    isRead: true
  });

  // 6. Create Seeding Analytics Data (Last 7 Days)
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const day = new Date(today);
    day.setDate(today.getDate() - i);
    const dateStr = day.toISOString().split('T')[0];
    
    // Generate organic growth values
    const factor = 7 - i;
    await db.analytics.insertOne({
      date: dateStr,
      views: 1200 + factor * 250 + Math.floor(Math.random() * 200),
      likes: 80 + factor * 25 + Math.floor(Math.random() * 15),
      comments: 15 + factor * 8 + Math.floor(Math.random() * 10),
      shares: 5 + factor * 3 + Math.floor(Math.random() * 5),
      activeUsers: 80 + factor * 10 + Math.floor(Math.random() * 8)
    });
  }

  console.log('\x1b[32m[Database Seeding]\x1b[0m Seeding completed successfully!');
}
