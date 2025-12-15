export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'none';

export interface LoggerOptions {
  namespace?: string;
  level?: LogLevel;
  maxDepth?: number;
}

export type GlobalConfig = {
  namespaces?: string;
  level?: LogLevel;
  activeLevels?: LogLevel[];
  maxDepth?: number;
};
