// Cache em memória — substitui Redis para rodar sem instalação
// Em produção, troque por Redis real
const store = new Map();

const client = {
  async get(key) {
    const entry = store.get(key);
    if (!entry) return null;
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      store.delete(key);
      return null;
    }
    return entry.value;
  },
  async set(key, value, options = {}) {
    const expiresAt = options.EX ? Date.now() + options.EX * 1000 : null;
    store.set(key, { value, expiresAt });
    return 'OK';
  },
  async del(key) {
    store.delete(key);
    return 1;
  },
  isOpen: true,
};

async function connectRedis() {
  return client;
}

module.exports = { client, connectRedis };
