// Keep existing phone identities unique while allowing email-only users.
// MongoDB 5+ supports sparse and non-sparse unique indexes on the same key.
let ready;
export function ensureEmailIndexes(collection) {
  if (!ready) {
    ready = migrate(collection).catch(error => {
      ready = undefined;
      throw error;
    });
  }
  return ready;
}

async function migrate(collection) {
  // Establish both constraints before retiring the legacy index. No documents
  // are rewritten, and real phone numbers remain unique throughout.
  await collection.createIndex({ loginEmail: 1 }, {
    name: "login_email_unique", unique: true, sparse: true,
  });
  await collection.createIndex({ phone: 1 }, {
    name: "phone_unique_sparse", unique: true, sparse: true,
  });

  const indexes = await collection.indexes();
  const legacy = indexes.find(index =>
    index.name === "phone_1" && index.key.phone === 1 &&
    Object.keys(index.key).length === 1 && index.unique === true &&
    !index.sparse && !index.partialFilterExpression
  );
  if (legacy) {
    try {
      await collection.dropIndex(legacy.name);
    } catch (error) {
      // Another application instance may complete the same migration first.
      if (error.code !== 27 && error.codeName !== "IndexNotFound") throw error;
    }
  }
}
