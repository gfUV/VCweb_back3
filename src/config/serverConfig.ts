/**
 * Server Configuration
 *
 * Centralized configuration for server settings loaded from environment variables.
 *
 * @module ServerConfig
 */

import dotenv from "dotenv"

dotenv.config()

/**
 * Server configuration object with all environment-based settings.
 */
export const ServerConfig = {
  /**
   * Port number for the server to listen on.
   * @default 3003
   */
  PORT: Number.parseInt(process.env.PORT || "3003", 10),

  /**
   * Allowed CORS origins for cross-origin requests.
   * Comma-separated list in environment variable.
   */
  CORS_ORIGINS: process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(",").map((origin) => origin.trim())
    : ["http://localhost:5173", "http://localhost:3000", "http://localhost:4173"],

  /**
   * Maximum participants allowed per room.
   * @default 10
   */
  MAX_PARTICIPANTS_PER_ROOM: Number.parseInt(process.env.MAX_PARTICIPANTS_PER_ROOM || "10", 10),

  /**
   * Backend 1 API URL for meeting validation.
   */
  BACKEND_API_URL: process.env.BACKEND_API_URL || "http://localhost:5000",

  /**
   * Enable or disable meeting validation against Backend 1.
   * @default true
   */
  VALIDATE_MEETINGS: process.env.VALIDATE_MEETINGS !== "false",

  /**
   * Node environment (development, production, test).
   * @default "development"
   */
  NODE_ENV: process.env.NODE_ENV || "development",
} as const
