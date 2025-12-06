/**
 * ICE Server Configuration
 *
 * Configuration for STUN/TURN servers used in WebRTC connections.
 * Provides NAT traversal capabilities for peer-to-peer connections.
 *
 * @module IceServerConfig
 */

import dotenv from "dotenv"

dotenv.config()

/**
 * Interface representing an ICE server configuration.
 */
export interface IceServer {
  urls: string | string[]
  username?: string
  credential?: string
}

/**
 * ICE Server configuration manager.
 */
export class IceServerConfig {
  /**
   * Default public STUN servers (Google).
   * These are free and reliable for most use cases.
   */
  private static readonly DEFAULT_STUN_SERVERS: IceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
    { urls: "stun:stun3.l.google.com:19302" },
    { urls: "stun:stun4.l.google.com:19302" },
  ]

  /**
   * Additional public STUN servers for redundancy.
   */
  private static readonly ADDITIONAL_STUN_SERVERS: IceServer[] = [
    { urls: "stun:stun.stunprotocol.org:3478" },
    { urls: "stun:stun.voip.eutelia.it:3478" },
  ]

  /**
   * Returns the complete list of ICE servers.
   * Includes STUN servers and optional TURN server if configured.
   *
   * @returns {IceServer[]} Array of ICE server configurations.
   */
  public static getIceServers(): IceServer[] {
    const servers: IceServer[] = [...this.DEFAULT_STUN_SERVERS, ...this.ADDITIONAL_STUN_SERVERS]

    // Add custom TURN server if configured
    const turnUrl = process.env.TURN_SERVER_URL
    const turnUsername = process.env.TURN_SERVER_USERNAME
    const turnCredential = process.env.TURN_SERVER_CREDENTIAL

    if (turnUrl && turnUsername && turnCredential) {
      servers.push({
        urls: turnUrl,
        username: turnUsername,
        credential: turnCredential,
      })
    }

    return servers
  }

  /**
   * Returns only STUN servers (no authentication required).
   *
   * @returns {IceServer[]} Array of STUN server configurations.
   */
  public static getStunServers(): IceServer[] {
    return [...this.DEFAULT_STUN_SERVERS, ...this.ADDITIONAL_STUN_SERVERS]
  }

  /**
   * Checks if a TURN server is configured.
   *
   * @returns {boolean} True if TURN server is available.
   */
  public static hasTurnServer(): boolean {
    return !!(process.env.TURN_SERVER_URL && process.env.TURN_SERVER_USERNAME && process.env.TURN_SERVER_CREDENTIAL)
  }
}
