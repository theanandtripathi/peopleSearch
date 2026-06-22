/**
 * logger.ts — Structured Logger
 *
 * A lightweight logger built on console that outputs structured JSON in
 * production and human-readable coloured output in development.
 *
 * We intentionally avoid Winston/Pino for now to keep dependencies minimal.
 * The interface is designed so it can be swapped to Winston/Pino later by
 * changing only this file — all call sites remain the same.
 *
 * Usage:
 *   import { logger } from '@/config/logger';
 *   logger.info('Server started', { port: 4000 });
 *   logger.error('Database error', { error: err.message });
 */

import { env, isDev } from './env';

type LogLevel = 'error' | 'warn' | 'info' | 'debug';
type LogMeta = Record<string, unknown>;

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
};

const LEVEL_COLORS: Record<LogLevel, string> = {
  error: '\x1b[31m', // red
  warn:  '\x1b[33m', // yellow
  info:  '\x1b[36m', // cyan
  debug: '\x1b[90m', // grey
};

const RESET = '\x1b[0m';

function shouldLog(level: LogLevel): boolean {
  return LEVEL_PRIORITY[level] <= LEVEL_PRIORITY[env.LOG_LEVEL];
}

function formatDev(level: LogLevel, message: string, meta?: LogMeta): string {
  const color = LEVEL_COLORS[level];
  const time = new Date().toTimeString().slice(0, 8);
  const label = level.toUpperCase().padEnd(5);
  const metaStr = meta && Object.keys(meta).length > 0
    ? `\n  ${JSON.stringify(meta, null, 2).split('\n').join('\n  ')}`
    : '';
  return `${color}${time} [${label}]${RESET} ${message}${metaStr}`;
}

function formatProd(level: LogLevel, message: string, meta?: LogMeta): string {
  return JSON.stringify({
    level,
    message,
    timestamp: new Date().toISOString(),
    ...meta,
  });
}

function log(level: LogLevel, message: string, meta?: LogMeta): void {
  if (!shouldLog(level)) return;

  const output = isDev
    ? formatDev(level, message, meta)
    : formatProd(level, message, meta);

  if (level === 'error') {
    console.error(output);
  } else if (level === 'warn') {
    console.warn(output);
  } else {
    console.log(output);
  }
}

export const logger = {
  error: (message: string, meta?: LogMeta) => log('error', message, meta),
  warn:  (message: string, meta?: LogMeta) => log('warn',  message, meta),
  info:  (message: string, meta?: LogMeta) => log('info',  message, meta),
  debug: (message: string, meta?: LogMeta) => log('debug', message, meta),
};
