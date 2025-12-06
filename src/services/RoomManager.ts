/**
 * Room Manager Service
 *
 * Manages meeting rooms, participants, and their states.
 * Provides CRUD operations for room and participant management.
 *
 * @module RoomManager
 */

import { Logger } from "../utils/Logger"
import { ServerConfig } from "../config/serverConfig"

/**
 * Represents a participant in a room.
 */
export interface Participant {
  /** Socket.io socket ID */
  socketId: string
  /** PeerJS peer ID (odiserId for compatibility) */
  odiserId: string
  /** User's display name */
  displayName: string
  /** User ID from authentication */
  userId: string
  /** Whether audio is enabled */
  isAudioEnabled: boolean
  /** Whether video is enabled */
  isVideoEnabled: boolean
  /** Timestamp when participant joined */
  joinedAt: Date
}

/**
 * Represents a meeting room.
 */
export interface Room {
  /** Room/Meeting ID */
  roomId: string
  /** Map of socket ID to participant */
  participants: Map<string, Participant>
  /** Maximum allowed participants */
  maxParticipants: number
  /** Timestamp when room was created */
  createdAt: Date
}

/**
 * Room information for external APIs.
 */
export interface RoomInfo {
  roomId: string
  participantCount: number
  maxParticipants: number
  participants: Omit<Participant, "socketId">[]
  createdAt: Date
}

/**
 * Manages all active rooms and their participants.
 */
export class RoomManager {
  private rooms: Map<string, Room>
  private logger: Logger

  constructor() {
    this.rooms = new Map()
    this.logger = new Logger("RoomManager")
  }

  /**
   * Creates a new room or returns existing one.
   *
   * @param {string} roomId - The room identifier.
   * @param {number} maxParticipants - Maximum participants allowed.
   * @returns {Room} The created or existing room.
   */
  public createRoom(roomId: string, maxParticipants: number = ServerConfig.MAX_PARTICIPANTS_PER_ROOM): Room {
    if (this.rooms.has(roomId)) {
      return this.rooms.get(roomId)!
    }

    const room: Room = {
      roomId,
      participants: new Map(),
      maxParticipants,
      createdAt: new Date(),
    }

    this.rooms.set(roomId, room)
    this.logger.info(`Room created: ${roomId} (max: ${maxParticipants})`)

    return room
  }

  /**
   * Gets a room by ID.
   *
   * @param {string} roomId - The room identifier.
   * @returns {Room | undefined} The room if found.
   */
  public getRoom(roomId: string): Room | undefined {
    return this.rooms.get(roomId)
  }

  /**
   * Adds a participant to a room.
   *
   * @param {string} roomId - The room identifier.
   * @param {Participant} participant - The participant to add.
   * @returns {{ success: boolean; error?: string }} Result of the operation.
   */
  public addParticipant(roomId: string, participant: Participant): { success: boolean; error?: string } {
    let room = this.rooms.get(roomId)

    if (!room) {
      room = this.createRoom(roomId)
    }

    if (room.participants.size >= room.maxParticipants) {
      this.logger.warn(`Room ${roomId} is full: ${room.participants.size}/${room.maxParticipants}`)
      return {
        success: false,
        error: "ROOM_FULL",
      }
    }

    room.participants.set(participant.socketId, participant)
    this.logger.info(
      `Participant ${participant.displayName} joined room ${roomId} ` +
        `(${room.participants.size}/${room.maxParticipants})`,
    )

    return { success: true }
  }

  /**
   * Removes a participant from a room.
   *
   * @param {string} roomId - The room identifier.
   * @param {string} socketId - The participant's socket ID.
   * @returns {Participant | undefined} The removed participant.
   */
  public removeParticipant(roomId: string, socketId: string): Participant | undefined {
    const room = this.rooms.get(roomId)

    if (!room) {
      return undefined
    }

    const participant = room.participants.get(socketId)

    if (participant) {
      room.participants.delete(socketId)
      this.logger.info(
        `Participant ${participant.displayName} left room ${roomId} ` +
          `(${room.participants.size}/${room.maxParticipants})`,
      )

      // Clean up empty rooms
      if (room.participants.size === 0) {
        this.rooms.delete(roomId)
        this.logger.info(`Room ${roomId} deleted (empty)`)
      }
    }

    return participant
  }

  /**
   * Gets all participants in a room except the specified one.
   *
   * @param {string} roomId - The room identifier.
   * @param {string} excludeSocketId - Socket ID to exclude.
   * @returns {Participant[]} Array of participants.
   */
  public getOtherParticipants(roomId: string, excludeSocketId: string): Participant[] {
    const room = this.rooms.get(roomId)

    if (!room) {
      return []
    }

    return Array.from(room.participants.values()).filter((p) => p.socketId !== excludeSocketId)
  }

  /**
   * Gets all participants in a room.
   *
   * @param {string} roomId - The room identifier.
   * @returns {Participant[]} Array of all participants.
   */
  public getAllParticipants(roomId: string): Participant[] {
    const room = this.rooms.get(roomId)

    if (!room) {
      return []
    }

    return Array.from(room.participants.values())
  }

  /**
   * Gets a participant by socket ID across all rooms.
   *
   * @param {string} socketId - The socket ID to find.
   * @returns {{ roomId: string; participant: Participant } | undefined}
   */
  public findParticipantBySocketId(socketId: string): { roomId: string; participant: Participant } | undefined {
    for (const [roomId, room] of this.rooms.entries()) {
      const participant = room.participants.get(socketId)
      if (participant) {
        return { roomId, participant }
      }
    }
    return undefined
  }

  /**
   * Updates a participant's media state.
   *
   * @param {string} roomId - The room identifier.
   * @param {string} socketId - The participant's socket ID.
   * @param {boolean} isAudioEnabled - Audio enabled state.
   * @param {boolean} isVideoEnabled - Video enabled state.
   * @returns {boolean} True if update was successful.
   */
  public updateMediaState(roomId: string, socketId: string, isAudioEnabled: boolean, isVideoEnabled: boolean): boolean {
    const room = this.rooms.get(roomId)

    if (!room) {
      return false
    }

    const participant = room.participants.get(socketId)

    if (!participant) {
      return false
    }

    participant.isAudioEnabled = isAudioEnabled
    participant.isVideoEnabled = isVideoEnabled

    this.logger.debug(
      `Media state updated for ${participant.displayName}: ` + `audio=${isAudioEnabled}, video=${isVideoEnabled}`,
    )

    return true
  }

  /**
   * Gets the total number of active rooms.
   *
   * @returns {number} Number of active rooms.
   */
  public getRoomCount(): number {
    return this.rooms.size
  }

  /**
   * Gets participant count for a specific room.
   *
   * @param {string} roomId - The room identifier.
   * @returns {number} Number of participants.
   */
  public getParticipantCount(roomId: string): number {
    const room = this.rooms.get(roomId)
    return room ? room.participants.size : 0
  }

  /**
   * Gets information about all rooms (for stats/debugging).
   *
   * @returns {RoomInfo[]} Array of room information.
   */
  public getAllRoomsInfo(): RoomInfo[] {
    const roomsInfo: RoomInfo[] = []

    for (const [roomId, room] of this.rooms.entries()) {
      roomsInfo.push({
        roomId,
        participantCount: room.participants.size,
        maxParticipants: room.maxParticipants,
        participants: Array.from(room.participants.values()).map((p) => ({
          odiserId: p.odiserId,
          displayName: p.displayName,
          userId: p.userId,
          isAudioEnabled: p.isAudioEnabled,
          isVideoEnabled: p.isVideoEnabled,
          joinedAt: p.joinedAt,
        })),
        createdAt: room.createdAt,
      })
    }

    return roomsInfo
  }
}
