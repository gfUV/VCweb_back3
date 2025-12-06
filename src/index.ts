/**
 * Voice Signaling Server - Main Entry Point
 *
 * Backend 3 for WebRTC voice/video transmission with Socket.io and PeerJS.
 * Handles real-time signaling, room management, and ICE server configuration.
 *
 * @module VoiceSignalingServer
 * @author VCweb Team
 * @version 1.0.0
 */

import { createServer } from "http";
import { Server as SocketServer } from "socket.io";
import { ExpressPeerServer } from "peer";
import express, {
  type Application,
  type Request,
  type Response,
} from "express";
import cors from "cors";
import { RoomManager } from "./services/RoomManager";
import { SocketHandler } from "./handlers/SocketHandler";
import { IceServerConfig } from "./config/iceServers";
import { ServerConfig } from "./config/serverConfig";
import { Logger } from "./utils/Logger";

/**
 * Main server class that orchestrates all services.
 */
class VoiceSignalingServer {
  private app: Application;
  private httpServer: ReturnType<typeof createServer>;
  private io!: SocketServer;
  private roomManager: RoomManager;
  private logger: Logger;

  constructor() {
    this.logger = new Logger("VoiceSignalingServer");
    this.app = express();
    this.httpServer = createServer(this.app);

    this.configureMiddleware();
    this.configurePeerServer();
    this.configureSocketIO();

    this.roomManager = new RoomManager();
    // Solo instancia SocketHandler sin asignarlo
    new SocketHandler(this.io, this.roomManager);

    this.configureRoutes();
  }

  /**
   * Configures Express middleware for CORS and JSON parsing.
   */
  private configureMiddleware(): void {
    this.app.use(
      cors({
        origin: ServerConfig.CORS_ORIGINS,
        credentials: true,
        methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
      })
    );
    this.app.use(express.json());
  }

  /**
   * Configures PeerJS server for WebRTC peer connection brokering.
   */
  private configurePeerServer(): void {
    const peerServer = ExpressPeerServer(this.httpServer, {
      path: "/",
      allow_discovery: true,
      corsOptions: {
        origin: ServerConfig.CORS_ORIGINS,
        credentials: true,
      },
    });

    peerServer.on("connection", (client) => {
      this.logger.info(`PeerJS client connected: ${client.getId()}`);
    });

    peerServer.on("disconnect", (client) => {
      this.logger.info(`PeerJS client disconnected: ${client.getId()}`);
    });

    peerServer.on("error", (error) => {
      this.logger.error("PeerJS server error:", error);
    });

    this.app.use("/peerjs", peerServer);
  }

  /**
   * Configures Socket.io server for real-time signaling.
   */
  private configureSocketIO(): void {
    this.io = new SocketServer(this.httpServer, {
      cors: {
        origin: ServerConfig.CORS_ORIGINS,
        credentials: true,
        methods: ["GET", "POST"],
      },
      transports: ["websocket", "polling"],
      pingTimeout: 60000,
      pingInterval: 25000,
      allowEIO3: true,

      allowRequest: (_req, callback) => {
        callback(null, true);
      },
    });
  }

  /**
   * Configures HTTP routes for health checks and ICE server info.
   */
  private configureRoutes(): void {
    /**
     * Health check endpoint.
     * @route GET /health
     */
    this.app.get("/health", (_req: Request, res: Response) => {
      res.json({
        status: "ok",
        service: "voice-signaling-server",
        timestamp: new Date().toISOString(),
        connections: this.io.engine.clientsCount,
        rooms: this.roomManager.getRoomCount(),
      });
    });

    /**
     * Returns available ICE servers for WebRTC connections.
     * @route GET /ice-servers
     */
    this.app.get("/ice-servers", (_req: Request, res: Response) => {
      res.json({
        success: true,
        iceServers: IceServerConfig.getIceServers(),
      });
    });

    /**
     * Returns server statistics.
     * @route GET /stats
     */
    this.app.get("/stats", (_req: Request, res: Response) => {
      res.json({
        success: true,
        stats: {
          totalConnections: this.io.engine.clientsCount,
          activeRooms: this.roomManager.getRoomCount(),
          rooms: this.roomManager.getAllRoomsInfo(),
        },
      });
    });
  }

  /**
   * Starts the server on the configured port.
   */
  public start(): void {
    this.httpServer.listen(ServerConfig.PORT, () => {
      this.logger.info(
        `🚀 Voice Signaling Server running on port ${ServerConfig.PORT}`
      );
      this.logger.info(`📡 PeerJS server available at /peerjs`);
      this.logger.info(`🔌 Socket.io server ready for connections`);
      this.logger.info(
        `🌐 CORS origins: ${ServerConfig.CORS_ORIGINS.join(", ")}`
      );
    });
  }
}

// Start the server
const server = new VoiceSignalingServer();
server.start();
