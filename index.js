import express from "express";
import "./backend/src/index.js";
import { app, server } from "./backend/src/lib/socket.js";

// Vercel's Express builder detects the root entrypoint by its Express import.
// Export the HTTP server so the Socket.IO WebSocket upgrade handler is retained.
if (typeof express !== "function" || typeof app !== "function" || !server) {
  throw new Error("Express/Socket.IO server failed to initialize");
}

export default server;
