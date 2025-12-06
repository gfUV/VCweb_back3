/**
 * Meeting Validator Service
 *
 * Validates meetings against Backend 1 (Firestore API).
 * Ensures meeting exists and is active before allowing participants to join.
 *
 * @module MeetingValidator
 */

import { ServerConfig } from "../config/serverConfig";
import { Logger } from "../utils/Logger";

/**
 * Response from Backend 1 meeting validation.
 */
interface MeetingValidationResponse {
  success: boolean;
  meeting?: {
    id: string;
    meetingId: string;
    hostId: string;
    maxParticipants: number;
    isActive: boolean;
    createdAt: string;
    participantCount?: number;
  };
  maxParticipants?: number;
  message?: string;
}

/**
 * Result of meeting validation.
 */
export interface ValidationResult {
  isValid: boolean;
  maxParticipants: number;
  errorCode?: string;
  errorMessage?: string;
}

/**
 * Service for validating meetings against Backend 1.
 */
export class MeetingValidator {
  private logger: Logger;
  private cache: Map<string, { result: ValidationResult; timestamp: number }>;
  private readonly CACHE_TTL_MS = 30000; // 30 seconds cache

  constructor() {
    this.logger = new Logger("MeetingValidator");
    this.cache = new Map();
  }

  /**
   * Validates a meeting against Backend 1.
   *
   * @param {string} meetingId - The meeting ID to validate.
   * @returns {Promise<ValidationResult>} Validation result.
   */
  public async validateMeeting(meetingId: string): Promise<ValidationResult> {
    // Skip validation if disabled
    if (!ServerConfig.VALIDATE_MEETINGS) {
      this.logger.debug(`Meeting validation disabled, allowing ${meetingId}`);
      return {
        isValid: true,
        maxParticipants: ServerConfig.MAX_PARTICIPANTS_PER_ROOM,
      };
    }

    // Check cache first
    const cached = this.cache.get(meetingId);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL_MS) {
      this.logger.debug(`Using cached validation for ${meetingId}`);
      return cached.result;
    }

    try {
      const response = await fetch(
        `${ServerConfig.BACKEND_API_URL}/api/meetings/${meetingId}`,
        {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(5000), // 5 second timeout
        }
      );

      const data: MeetingValidationResponse =
        (await response.json()) as MeetingValidationResponse;

      if (!response.ok || !data.success) {
        const result: ValidationResult = {
          isValid: false,
          maxParticipants: 0,
          errorCode: "MEETING_NOT_FOUND",
          errorMessage: data.message || "Meeting not found or expired",
        };
        this.cache.set(meetingId, { result, timestamp: Date.now() });
        return result;
      }

      if (!data.meeting?.isActive) {
        const result: ValidationResult = {
          isValid: false,
          maxParticipants: 0,
          errorCode: "MEETING_INACTIVE",
          errorMessage: "Meeting is no longer active",
        };
        this.cache.set(meetingId, { result, timestamp: Date.now() });
        return result;
      }

      const result: ValidationResult = {
        isValid: true,
        maxParticipants:
          data.maxParticipants ||
          data.meeting.maxParticipants ||
          ServerConfig.MAX_PARTICIPANTS_PER_ROOM,
      };

      this.cache.set(meetingId, { result, timestamp: Date.now() });
      this.logger.info(`Meeting ${meetingId} validated successfully`);

      return result;
    } catch (error) {
      this.logger.error(`Error validating meeting ${meetingId}:`, error);

      // On network error, allow connection (fail open for better UX)
      // In production, you might want to fail closed instead
      return {
        isValid: true,
        maxParticipants: ServerConfig.MAX_PARTICIPANTS_PER_ROOM,
        errorMessage:
          "Validation service unavailable, proceeding with defaults",
      };
    }
  }

  /**
   * Clears the validation cache for a specific meeting.
   *
   * @param {string} meetingId - The meeting ID to clear.
   */
  public clearCache(meetingId: string): void {
    this.cache.delete(meetingId);
  }

  /**
   * Clears the entire validation cache.
   */
  public clearAllCache(): void {
    this.cache.clear();
  }
}
