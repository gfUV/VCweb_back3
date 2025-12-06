/**
 * Socket Handler
 *
 * Handles all Socket.io events for WebRTC signaling.
 * Manages room joining, leaving, and WebRTC offer/answer/ICE candidate exchange.
 *
 * @module SocketHandler
 */

import type { Server as SocketServer, Socket } from "socket.io"
import type { RoomManager, Participant } from "../services/RoomManager"
import { MeetingValidator, type ValidationResult } from "../services/MeetingValidator"
import { IceServerConfig } from "../config/iceServers"
import { Logger } from "../utils/Logger"

/**
 * Payload for join-room event.
 */
interface JoinRoomPayload {
  roomId: string
  displayName: string
}

/**
 * Payload for leave-room event.
 */
interface LeaveRoomPayload {
  roomId: string
}

/**
 * Payload for WebRTC offer event.
 */
interface WebRTCOfferPayload {
  targetSocketId: string
  offer: RTCSessionDescriptionInit
}

/**
 * Payload for WebRTC answer event.
 */
interface WebRTCAnswerPayload {
  targetSocketId: string
  answer: RTCSessionDescriptionInit
}

/**
 * Payload for ICE candidate event.
 */
interface IceCandidatePayload {
  targetSocketId: string
  candidate: RTCIceCandidateInit
}

/**
 * Payload for media state change event.
 */
interface MediaStatePayload {
  roomId: string
  isAudioEnabled: boolean
  isVideoEnabled: boolean
}

/**
 * Handles all socket.io events for signaling.
 */
export class SocketHandler {
  private io: SocketServer
  private roomManager: RoomManager
  private meetingValidator: MeetingValidator
  private logger: Logger

  constructor(io: SocketServer, roomManager: RoomManager) {
    this.io = io
    this.roomManager = roomManager
    this.meetingValidator = new MeetingValidator()
    this.logger = new Logger("SocketHandler")

    this.setupEventHandlers()
  }

  /**
   * Sets up all socket event handlers.
   */
  private setupEventHandlers(): void {
    this.io.on("connection", (socket: Socket) => {
      const userId = socket.handshake.auth.userId || socket.id
      this.logger.info(`Client connected: ${socket.id} (userId: ${userId})`)

      // Send ICE servers on connection
      socket.emit("ice-servers", {
        iceServers: IceServerConfig.getIceServers(),
      })

      // Register event handlers
      socket.on("join-room", (data: JoinRoomPayload) => this.handleJoinRoom(socket, userId, data))

      socket.on("leave-room", (data: LeaveRoomPayload) => this.handleLeaveRoom(socket, data))

      socket.on("webrtc-offer", (data: WebRTCOfferPayload) => this.handleWebRTCOffer(socket, data))

      socket.on("webrtc-answer", (data: WebRTCAnswerPayload) => this.handleWebRTCAnswer(socket, data))

      socket.on("ice-candidate", (data: IceCandidatePayload) => this.handleIceCandidate(socket, data))

      socket.on("media-state-change", (data: MediaStatePayload) => this.handleMediaStateChange(socket, data))

      socket.on("disconnect", () => this.handleDisconnect(socket))
    })
  }

  /**
   * Handles client joining a room.
   *
   * @param {Socket} socket - The client socket.
   * @param {string} userId - The user's ID.
   * @param {JoinRoomPayload} data - Join room data.
   */
  private async handleJoinRoom(socket: Socket, userId: string, data: JoinRoomPayload): Promise<void> {
    const { roomId, displayName } = data

    if (!roomId) {
      socket.emit("error", { message: "Room ID is required" })
      return
    }

    this.logger.info(`User ${displayName} (${userId}) attempting to join room ${roomId}`)

    // Validate meeting against Backend 1
    const validation: ValidationResult = await this.meetingValidator.validateMeeting(roomId)

    if (!validation.isValid) {
      this.logger.warn(`Meeting validation failed for ${roomId}: ${validation.errorCode}`)
      socket.emit("error", {
        code: validation.errorCode,
        message: validation.errorMessage,
      })
      return
    }

    // Create participant
    const participant: Participant = {
      socketId: socket.id,
      odiserId: userId, // PeerJS uses userId as peer ID
      displayName: displayName || `User-${socket.id.substring(0, 6)}`,
      userId,
      isAudioEnabled: true,
      isVideoEnabled: true,
      joinedAt: new Date(),
    }

    // Create room with validated max participants
    this.roomManager.createRoom(roomId, validation.maxParticipants)

    // Try to add participant
    const result = this.roomManager.addParticipant(roomId, participant)

    if (!result.success) {
      const room = this.roomManager.getRoom(roomId)
      socket.emit("room-full", {
        message: "Room is full",
        max: room?.maxParticipants || 0,
      })
      return
    }

    // Join socket.io room
    socket.join(roomId)

    // Get other participants to notify new user
    const otherParticipants = this.roomManager.getOtherParticipants(roomId, socket.id)

    // Send existing participants to the new user
    socket.emit("room-participants", {
      participants: otherParticipants.map((p) => ({
        socketId: p.socketId,
        odiserId: p.odiserId,
        displayName: p.displayName,
        isAudioEnabled: p.isAudioEnabled,
        isVideoEnabled: p.isVideoEnabled,
      })),
    })

    // Notify others about the new participant
    socket.to(roomId).emit("participant-joined", {
      socketId: socket.id,
      odiserId: userId,
      displayName: participant.displayName,
      isAudioEnabled: participant.isAudioEnabled,
      isVideoEnabled: participant.isVideoEnabled,
    })

    this.logger.info(
      `User ${displayName} successfully joined room ${roomId} ` +
        `(${this.roomManager.getParticipantCount(roomId)} participants)`,
    )
  }

  /**
   * Handles client leaving a room.
   *
   * @param {Socket} socket - The client socket.
   * @param {LeaveRoomPayload} data - Leave room data.
   */
  private handleLeaveRoom(socket: Socket, data: LeaveRoomPayload): void {
    const { roomId } = data

    if (!roomId) {
      return
    }

    this.leaveRoom(socket, roomId)
  }

  /**
   * Internal method to remove participant from room.
   *
   * @param {Socket} socket - The client socket.
   * @param {string} roomId - The room ID.
   */
  private leaveRoom(socket: Socket, roomId: string): void {
    const participant = this.roomManager.removeParticipant(roomId, socket.id)

    if (participant) {
      socket.leave(roomId)

      // Notify others
      socket.to(roomId).emit("participant-left", {
        socketId: socket.id,
        odiserId: participant.odiserId,
      })

      this.logger.info(
        `User ${participant.displayName} left room ${roomId} ` +
          `(${this.roomManager.getParticipantCount(roomId)} remaining)`,
      )
    }
  }

  /**
   * Handles WebRTC offer forwarding.
   *
   * @param {Socket} socket - The sender socket.
   * @param {WebRTCOfferPayload} data - Offer data.
   */
  private handleWebRTCOffer(socket: Socket, data: WebRTCOfferPayload): void {
    const { targetSocketId, offer } = data

    this.logger.debug(`Forwarding offer from ${socket.id} to ${targetSocketId}`)

    this.io.to(targetSocketId).emit("webrtc-offer", {
      senderSocketId: socket.id,
      offer,
    })
  }

  /**
   * Handles WebRTC answer forwarding.
   *
   * @param {Socket} socket - The sender socket.
   * @param {WebRTCAnswerPayload} data - Answer data.
   */
  private handleWebRTCAnswer(socket: Socket, data: WebRTCAnswerPayload): void {
    const { targetSocketId, answer } = data

    this.logger.debug(`Forwarding answer from ${socket.id} to ${targetSocketId}`)

    this.io.to(targetSocketId).emit("webrtc-answer", {
      senderSocketId: socket.id,
      answer,
    })
  }

  /**
   * Handles ICE candidate forwarding.
   *
   * @param {Socket} socket - The sender socket.
   * @param {IceCandidatePayload} data - ICE candidate data.
   */
  private handleIceCandidate(socket: Socket, data: IceCandidatePayload): void {
    const { targetSocketId, candidate } = data

    this.logger.debug(`Forwarding ICE candidate from ${socket.id} to ${targetSocketId}`)

    this.io.to(targetSocketId).emit("ice-candidate", {
      senderSocketId: socket.id,
      candidate,
    })
  }

  /**
   * Handles media state changes (mute/unmute).
   *
   * @param {Socket} socket - The client socket.
   * @param {MediaStatePayload} data - Media state data.
   */
  private handleMediaStateChange(socket: Socket, data: MediaStatePayload): void {
    const { roomId, isAudioEnabled, isVideoEnabled } = data

    const updated = this.roomManager.updateMediaState(roomId, socket.id, isAudioEnabled, isVideoEnabled)

    if (updated) {
      // Notify others in the room
      socket.to(roomId).emit("media-state-changed", {
        socketId: socket.id,
        isAudioEnabled,
        isVideoEnabled,
      })

      this.logger.debug(`Media state changed for ${socket.id}: audio=${isAudioEnabled}, video=${isVideoEnabled}`)
    }
  }

  /**
   * Handles client disconnection.
   *
   * @param {Socket} socket - The disconnected socket.
   */
  private handleDisconnect(socket: Socket): void {
    this.logger.info(`Client disconnected: ${socket.id}`)

    // Find and remove from any room
    const found = this.roomManager.findParticipantBySocketId(socket.id)

    if (found) {
      this.leaveRoom(socket, found.roomId)
    }
  }
}
