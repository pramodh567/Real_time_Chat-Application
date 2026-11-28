import "./backend/src/index.js";
import { server } from "./backend/src/lib/socket.js";

// Export the HTTP server (not just the Express callback) so Socket.IO can
// handle WebSocket upgrades on the same Vercel deployment.
export default server;
