const mongoose = require('mongoose');

/**
 * express-rate-limit store backed by MongoDB, so every API instance shares one
 * counter per key (an in-memory store resets on restart and diverges across
 * instances). It reuses the app's existing database: no Redis to provision.
 *
 * Each key is one document { _id, hits, resetAt }. increment() is a single
 * atomic pipeline update: it starts a fresh window when the old one has
 * expired, otherwise adds one hit. A TTL index removes stale windows.
 */
class MongoRateLimitStore {
  constructor({ collectionName = 'rate_limits', prefix = 'rl:' } = {}) {
    this.collectionName = collectionName;
    this.prefix = prefix;
    this.localKeys = false;
    this.indexReady = null;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  get collection() {
    return mongoose.connection.collection(this.collectionName);
  }

  async ensureIndex() {
    this.indexReady ??= this.collection
      .createIndex({ resetAt: 1 }, { expireAfterSeconds: 0 })
      .catch((err) => {
        this.indexReady = null;
        throw err;
      });
    return this.indexReady;
  }

  async increment(key) {
    await this.ensureIndex();
    const now = new Date();
    const expired = { $lte: [{ $ifNull: ['$resetAt', new Date(0)] }, now] };
    const doc = await this.collection.findOneAndUpdate(
      { _id: this.prefix + key },
      [
        {
          $set: {
            hits: { $cond: [expired, 1, { $add: ['$hits', 1] }] },
            resetAt: { $cond: [expired, new Date(now.getTime() + this.windowMs), '$resetAt'] },
          },
        },
      ],
      { upsert: true, returnDocument: 'after' },
    );
    return { totalHits: doc.hits, resetTime: doc.resetAt };
  }

  async get(key) {
    const doc = await this.collection.findOne({ _id: this.prefix + key });
    if (!doc || doc.resetAt <= new Date()) return undefined;
    return { totalHits: doc.hits, resetTime: doc.resetAt };
  }

  async decrement(key) {
    await this.collection.updateOne({ _id: this.prefix + key, hits: { $gt: 0 } }, { $inc: { hits: -1 } });
  }

  async resetKey(key) {
    await this.collection.deleteOne({ _id: this.prefix + key });
  }
}

module.exports = MongoRateLimitStore;
