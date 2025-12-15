import type { LogLevel } from './types';

export const LOG_COLORS: Record<LogLevel, string> = {
  debug: '#3E69B5',
  info: '#59c260',
  warn: '#d2b37e',
  error: '#b64938',
  none: '#fff',
} as const;

export const DEFAULT_NAMESPACE = 'app';
