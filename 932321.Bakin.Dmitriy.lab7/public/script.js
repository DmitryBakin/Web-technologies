const form = document.getElementById("comment-form");
const commentsBlock = document.getElementById("comments");
const message = document.getElementById("message");

async function loadComments() {
  const postId = document.getElementById("filter-post-id").value;
  const url = postId ? "/api/comments?post_id=" + encodeURIComponent(postId) : "/api/comments";
  const response = await fetch(url);
  const comments = await response.json();
  commentsBlock.innerHTML = "";

  if (comments.length === 0) {
    commentsBlock.textContent = "Комментариев пока нет.";
    return;
  }

  comments.forEach(comment => {
    const item = document.createElement("div");
    item.className = "comment";

    const title = document.createElement("strong");
    title.textContent = comment.author + " — пост №" + comment.post_id;

    const date = document.createElement("small");
    date.textContent = " | " + comment.created_at;

    const text = document.createElement("p");
    text.textContent = comment.content;

    const button = document.createElement("button");
    button.className = "delete-button";
    button.textContent = "Удалить";
    button.addEventListener("click", () => deleteComment(comment.id));

    item.append(title, date, text, button);
    commentsBlock.append(item);
  });
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const data = {
    post_id: Number(document.getElementById("post-id").value),
    author: document.getElementById("author").value,
    content: document.getElementById("content").value
  };

  const response = await fetch("/api/comments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
  const result = await response.json();
  message.textContent = response.ok ? "Комментарий добавлен." : result.error;

  if (response.ok) {
    form.reset();
    document.getElementById("post-id").value = 1;
    loadComments();
  }
});

async function deleteComment(id) {
  const response = await fetch("/api/comments/" + id, { method: "DELETE" });
  if (response.ok) {
    loadComments();
  } else {
    const result = await response.json();
    message.textContent = result.error;
  }
}

document.getElementById("load-button").addEventListener("click", loadComments);
loadComments();
