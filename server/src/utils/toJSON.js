/** Mongoose plugin: expose `id` instead of `_id`, drop `__v`. */
module.exports = function toJSONPlugin(schema) {
  const existing = schema.get('toJSON') || {};
  schema.set('toJSON', {
    ...existing,
    virtuals: true,
    versionKey: false,
    transform(doc, ret, options) {
      ret.id = String(ret._id);
      delete ret._id;
      return existing.transform ? existing.transform(doc, ret, options) : ret;
    },
  });
};
