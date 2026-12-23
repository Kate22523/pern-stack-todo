const express = require("express");
const app = express();
const cors = require("cors");
const pool = require("./db");
const path = require("path");

const PORT = process.env.PORT || 5000;


// MIDDLEWARE

app.use(cors());
app.use(express.json());


// PRODUCTION CONFIGURATION

if (process.env.NODE_ENV === "production") {
  // React frontend is served separately by Nginx
}


// ==========================================
// HEALTH CHECK ENDPOINTS
// ==========================================


// Liveness Check
// Checks whether the Express application is running

app.get("/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "backend"
  });
});


// Readiness Check
// Checks whether PostgreSQL is accessible

app.get("/ready", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.status(200).json({
      status: "ready",
      database: "connected"
    });

  } catch (err) {
    console.error("Database readiness check failed:", err.message);

    res.status(503).json({
      status: "not ready",
      database: "unavailable"
    });
  }
});


// ==========================================
// TODO API ROUTES
// ==========================================


// Get all todos

app.get("/api/todos", async (req, res) => {
  try {
    const allTodos = await pool.query("SELECT * FROM todo");

    res.status(200).json(allTodos.rows);

  } catch (err) {
    console.error(err.message);
  }
});


// Get a todo

app.get("/api/todos/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const todo = await pool.query(
      "SELECT * FROM todo WHERE todo_id = $1",
      [id]
    );

    res.status(200).json(todo.rows[0]);

  } catch (err) {
    console.error(err.message);
  }
});


// Create a todo

app.post("/api/todos", async (req, res) => {
  try {
    const { description } = req.body;

    const newTodo = await pool.query(
      "INSERT INTO todo (description) VALUES($1) RETURNING *",
      [description]
    );

    res.status(200).json(newTodo.rows[0]);

  } catch (err) {
    console.error(err.message);
  }
});


// Update a todo

app.put("/api/todos/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { description } = req.body;

    await pool.query(
      "UPDATE todo SET description = $1 WHERE todo_id = $2",
      [description, id]
    );

    res.status(200).json("todo was updated");

  } catch (err) {
    console.error(err.message);
  }
});


// Delete a todo

app.delete("/api/todos/:id", async (req, res) => {
  try {
    const { id } = req.params;

    await pool.query(
      "DELETE FROM todo WHERE todo_id = $1",
      [id]
    );

    res.status(200).json("todo was deleted");

  } catch (err) {
    console.error(err.message);
  }
});


// ==========================================
// START SERVER
// ==========================================

app.listen(PORT, () => {
  console.log(`Server is starting on port ${PORT}`);
});