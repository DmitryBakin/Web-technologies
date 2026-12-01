const Database = require("better-sqlite3");
const db = new Database("comments.db");

db.exec(`
  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    author TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

function getComments(postId) {
  if (postId !== undefined) {
    return db.prepare("SELECT * FROM comments WHERE post_id = ? ORDER BY created_at DESC, id DESC").all(postId);
  }
  return db.prepare("SELECT * FROM comments ORDER BY created_at DESC, id DESC").all();
}

function addComment(postId, author, content) {
  const result = db.prepare(
    "INSERT INTO comments (post_id, author, content) VALUES (?, ?, ?)"
  ).run(postId, author, content);
  return db.prepare("SELECT * FROM comments WHERE id = ?").get(result.lastInsertRowid);
}

function deleteComment(id) {
  return db.prepare("DELETE FROM comments WHERE id = ?").run(id).changes > 0;
}

module.exports = { getComments, addComment, deleteComment };
