/**
 * WebRTC Type Definitions
 *
 * TypeScript type declarations for WebRTC interfaces.
 *
 * @module WebRTCTypes
 */

/**
 * RTCSessionDescription initialization options.
 */
declare interface RTCSessionDescriptionInit {
  type: RTCSdpType
  sdp?: string
}

/**
 * RTCIceCandidate initialization options.
 */
declare interface RTCIceCandidateInit {
  candidate?: string
  sdpMid?: string | null
  sdpMLineIndex?: number | null
  usernameFragment?: string | null
}

/**
 * SDP type for session descriptions.
 */
declare type RTCSdpType = "answer" | "offer" | "pranswer" | "rollback"
