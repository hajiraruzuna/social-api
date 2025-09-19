const express = require("express");
const fs = require("fs").promises;
const path = require("path");
const cors = require("cors");

const app = express();
app.use(express.json());
app.use(cors());

const POSTS_FILE = path.join(__dirname, "data", "posts.json");

async function ensurePostsFile() {
  try {
    await fs.access(POSTS_FILE);
  } catch (err) {
    // create folder if missing, then file with empty array
    await fs.mkdir(path.dirname(POSTS_FILE), { recursive: true });
    await fs.writeFile(POSTS_FILE, "[]", "utf8");
  }
}

async function readPosts() {
  await ensurePostsFile();
  const raw = await fs.readFile(POSTS_FILE, "utf8");
  try {
    return JSON.parse(raw || "[]");
  } catch (err) {
    // if corrupted, reset to empty array and return []
    await fs.writeFile(POSTS_FILE, "[]", "utf8");
    return [];
  }
}

async function savePosts(posts) {
  await fs.writeFile(POSTS_FILE, JSON.stringify(posts, null, 2), "utf8");
}

// Root route (helps avoid "Cannot GET /")
app.get("/", (req, res) => {
  res.json({ message: "SocialConnect API is running. Use /api/posts" });
});

// Task 2: Get all posts (newest first)
app.get("/api/posts", async (req, res) => {
  try {
    const posts = await readPosts();
    posts.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    res.json(posts);
  } catch (err) {
    console.error("Error reading posts:", err);
    res.status(500).json({ error: "Failed to load posts" });
  }
});

// Task 1: Create a new post
app.post("/api/posts", async (req, res) => {
  try {
    const { content, author, tags } = req.body;

    // Validation
    if (!content || !author) {
      return res.status(400).json({ error: "Content and author are required." });
    }
    if (typeof content !== "string" || content.length < 1 || content.length > 280) {
      return res.status(400).json({ error: "Content must be 1-280 characters." });
    }
    if (tags !== undefined) {
      if (!Array.isArray(tags)) {
        return res.status(400).json({ error: "Tags must be an array of strings (max 5)." });
      }
      if (tags.length > 5) {
        return res.status(400).json({ error: "A maximum of 5 tags is allowed." });
      }
      for (const t of tags) {
        if (typeof t !== "string") {
          return res.status(400).json({ error: "Each tag must be a string." });
        }
      }
    }

    const newPost = {
      postId: Date.now().toString(),
      content,
      author,
      tags: tags || [],
      createdAt: new Date().toISOString(),
      likes: 0,
      status: "published",
    };

    const posts = await readPosts();
    posts.push(newPost);
    await savePosts(posts);

    res.status(201).json(newPost);
  } catch (err) {
    console.error("Error creating post:", err);
    res.status(500).json({ error: "Failed to create post." });
  }
});

// Optional: health route
app.get("/health", (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});