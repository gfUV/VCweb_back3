/**
 * Logger Utility
 *
 * Provides structured logging with different log levels and context.
 *
 * @module Logger
 */

import { ServerConfig } from "../config/serverConfig"

/**
 * Log levels enumeration.
 */
enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

/**
 * Logger class for structured logging.
 */
export class Logger {
  private context: string
  private minLevel: LogLevel

  /**
   * Creates a new Logger instance.
   *
   * @param {string} context - The context/module name for log messages.
   */
  constructor(context: string) {
    this.context = context
    this.minLevel = ServerConfig.NODE_ENV === "production" ? LogLevel.INFO : LogLevel.DEBUG
  }

  /**
   * Formats a log message with timestamp and context.
   *
   * @param {string} level - The log level.
   * @param {string} message - The log message.
   * @returns {string} Formatted log message.
   */
  private format(level: string, message: string): string {
    const timestamp = new Date().toISOString()
    return `[${timestamp}] [${level}] [${this.context}] ${message}`
  }

  /**
   * Logs a debug message.
   *
   * @param {string} message - The message to log.
   * @param {...unknown[]} args - Additional arguments.
   */
  public debug(message: string, ...args: unknown[]): void {
    if (this.minLevel <= LogLevel.DEBUG) {
      console.debug(this.format("DEBUG", message), ...args)
    }
  }

  /**
   * Logs an info message.
   *
   * @param {string} message - The message to log.
   * @param {...unknown[]} args - Additional arguments.
   */
  public info(message: string, ...args: unknown[]): void {
    if (this.minLevel <= LogLevel.INFO) {
      console.info(this.format("INFO", message), ...args)
    }
  }

  /**
   * Logs a warning message.
   *
   * @param {string} message - The message to log.
   * @param {...unknown[]} args - Additional arguments.
   */
  public warn(message: string, ...args: unknown[]): void {
    if (this.minLevel <= LogLevel.WARN) {
      console.warn(this.format("WARN", message), ...args)
    }
  }

  /**
   * Logs an error message.
   *
   * @param {string} message - The message to log.
   * @param {...unknown[]} args - Additional arguments.
   */
  public error(message: string, ...args: unknown[]): void {
    if (this.minLevel <= LogLevel.ERROR) {
      console.error(this.format("ERROR", message), ...args)
    }
  }
}
