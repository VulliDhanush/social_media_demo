import { EventEmitter } from 'events';

class RedisMock extends EventEmitter {
  constructor() {
    super();
    this.store = new Map();
    this.expiries = new Map();
    console.log('\x1b[35m[Redis Service]\x1b[0m In-memory Redis Mock initialized successfully.');
  }

  // Redis GET
  async get(key) {
    this._checkExpiry(key);
    const value = this.store.get(key);
    const logVal = value ? (value.length > 50 ? value.substring(0, 50) + '...' : value) : 'nil';
    console.log(`\x1b[35m[Redis GET]\x1b[0m ${key} -> "${logVal}"`);
    return value ? JSON.parse(value) : null;
  }

  // Redis SET with optional expiry
  async set(key, value, mode, durationSeconds) {
    const valString = JSON.stringify(value);
    this.store.set(key, valString);
    
    if (mode === 'EX' && durationSeconds) {
      const expiryTime = Date.now() + durationSeconds * 1000;
      this.expiries.set(key, expiryTime);
      console.log(`\x1b[35m[Redis SET]\x1b[0m ${key} = "${valString.substring(0, 40)}..." (Expires in ${durationSeconds}s)`);
    } else {
      console.log(`\x1b[35m[Redis SET]\x1b[0m ${key} = "${valString.substring(0, 40)}..."`);
    }
    return 'OK';
  }

  // Redis DEL
  async del(key) {
    const deleted = this.store.delete(key);
    this.expiries.delete(key);
    console.log(`\x1b[35m[Redis DEL]\x1b[0m ${key} -> ${deleted ? 'Deleted' : 'Not Found'}`);
    return deleted ? 1 : 0;
  }

  // Redis KEYS
  async keys(pattern) {
    const keysArray = [];
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    
    for (const key of this.store.keys()) {
      this._checkExpiry(key);
      if (this.store.has(key) && regex.test(key)) {
        keysArray.push(key);
      }
    }
    console.log(`\x1b[35m[Redis KEYS]\x1b[0m Matching: "${pattern}" -> Found ${keysArray.length} keys`);
    return keysArray;
  }

  // Redis PUBLISH
  async publish(channel, message) {
    const messageStr = typeof message === 'string' ? message : JSON.stringify(message);
    console.log(`\x1b[35m[Redis PUB]\x1b[0m Published to channel "\x1b[32m${channel}\x1b[35m": ${messageStr.substring(0, 100)}...`);
    this.emit(channel, messageStr);
    return 1; // 1 subscriber received it (simplified)
  }

  // Redis SUBSCRIBE
  async subscribe(channel, callback) {
    console.log(`\x1b[35m[Redis SUB]\x1b[0m Subscribed to channel "\x1b[32m${channel}\x1b[35m"`);
    this.on(channel, (messageStr) => {
      let parsed = messageStr;
      try {
        parsed = JSON.parse(messageStr);
      } catch (e) {
        // Message is simple string
      }
      callback(parsed);
    });
  }

  _checkExpiry(key) {
    if (this.expiries.has(key)) {
      const expiryTime = this.expiries.get(key);
      if (Date.now() > expiryTime) {
        this.store.delete(key);
        this.expiries.delete(key);
        console.log(`\x1b[31m[Redis Expiry]\x1b[0m Key "${key}" expired and was evicted from cache.`);
      }
    }
  }
}

export const redis = new RedisMock();
export default redis;
