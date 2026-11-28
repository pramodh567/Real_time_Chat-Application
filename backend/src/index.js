import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import cors from "cors";
import path from "path";

import { connectDB } from "./lib/db.js";
import authRoutes from "./routes/auth.route.js";
import messageRoutes from "./routes/message.route.js";
import { app, server } from "./lib/socket.js";

dotenv.config();

const PORT = process.env.PORT || 5001;

const allowedOrigins = new Set(
  [
    "http://localhost:5173",
    ...(process.env.CLIENT_URL || "").split(","),
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "",
  ]
    .map((origin) => origin.trim())
    .filter(Boolean)
);

app.set("trust proxy", 1);
app.use(express.json({ limit: "10mb" }));
app.use(cookieParser());
app.use(
  cors({
    origin(origin, callback) {
      // Requests from the same origin do not send an Origin header in every
      // context; permit those and known local/Vercel project origins.
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error("Origin is not allowed by CORS"));
    },
    credentials: true,
  })
);

// Reuse a warm MongoDB connection on Vercel. A failed connection is not cached,
// so a later invocation can retry instead of inheriting a rejected promise.
let dbConnectionPromise;
const ensureDB = async () => {
  if (!dbConnectionPromise) {
    dbConnectionPromise = connectDB().catch((error) => {
      dbConnectionPromise = null;
      throw error;
    });
  }
  return dbConnectionPromise;
};

app.use("/api", async (req, res, next) => {
  try {
    await ensureDB();
    next();
  } catch (error) {
    next(error);
  }
});

app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "ok", database: "connected" });
});

app.use("/api/auth", authRoutes);
app.use("/api/messages", messageRoutes);

// The frontend build is copied to /public by the root build script.
// Serve its assets and provide React Router's SPA fallback from Express.
app.use(express.static(path.join(process.cwd(), "public")));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/") || req.path.startsWith("/socket.io/")) {
    return next();
  }
  res.sendFile(path.join(process.cwd(), "public", "index.html"), (error) => {
    if (error) next(error);
  });
});

app.use((err, req, res, next) => {
  console.error("Application error:", err);
  if (res.headersSent) return next(err);
  res.status(500).json({ message: "Internal Server Error" });
});

// Local development uses a regular listener. Vercel imports the exported
// HTTP server and manages its lifecycle itself.
if (process.env.VERCEL !== "1") {
  ensureDB()
    .then(() => {
      server.listen(PORT, () => {
        console.log(`🚀 Server is running on PORT: ${PORT}`);
      });
    })
    .catch((error) => {
      console.error("Unable to start server:", error);
      process.exitCode = 1;
    });
}

export default app;
