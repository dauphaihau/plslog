export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'none';

export interface DedupConfig {
  enabled: boolean;
  flushInterval?: number;
}

export interface DedupEntry {
  key: string;
  level: LogLevel;
  message: string;
  args: unknown[];
  count: number;
  firstTimestamp: number;
  lastTimestamp: number;
  flushTimeoutId?: number;
}

export interface LoggerOptions {
  namespace?: string;
  level?: LogLevel;
  maxDepth?: number;
  dedup?: Partial<DedupConfig>;
}

export type GlobalConfig = {
  namespaces?: string;
  level?: LogLevel;
  activeLevels?: LogLevel[];
  maxDepth?: number;
  dedup?: Partial<DedupConfig>;
};
