const express = require("express");
const { getComments, addComment, deleteComment } = require("./db");

const app = express();
app.use(express.json());
app.use(express.static("public"));

app.get("/", (req, res) => {
  res.sendFile(__dirname + "/public/index.html");
});

// GET: все комментарии выбранного поста
app.get("/api/comments", (req, res) => {
  if (req.query.post_id !== undefined) {
    const postId = Number(req.query.post_id);
    if (!Number.isInteger(postId) || postId < 0) {
      return res.status(400).json({ error: "Invalid post_id" });
    }
    return res.json(getComments(postId));
  }
  res.json(getComments());
});

// POST: создать комментарий
app.post("/api/comments", (req, res) => {
  const postId = Number(req.body.post_id);
  const author = String(req.body.author || "").trim();
  const content = String(req.body.content || "").trim();

  if (!content) {
    return res.status(400).json({ error: "Content cannot be empty" });
  }
  if (!Number.isInteger(postId) || postId < 0) {
    return res.status(400).json({ error: "Invalid post_id" });
  }
  if (!author) {
    return res.status(400).json({ error: "Author cannot be empty" });
  }

  // Проверка существования поста не выполняется по условию варианта
  const comment = addComment(postId, author, content);
  res.status(201).json(comment);
});

// DELETE: удалить комментарий по ID
app.delete("/api/comments/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: "Invalid comment ID" });
  }
  if (!deleteComment(id)) {
    return res.status(404).json({ error: "Comment not found" });
  }
  res.json({ message: "Comment deleted" });
});

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "Invalid JSON" });
  }
  next(err);
});

app.listen(3001, () => {
  console.log("Сервер запущен: http://localhost:3001");
});
