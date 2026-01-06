export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'none';

export type FilterMode = 'redact' | 'hide' | 'type' | 'length';

export type FilterFieldPredicate = (key: string, value: any, path: string[]) => boolean;

export type FilterFieldConfig = string | RegExp | FilterFieldPredicate;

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
  filterOptions?: LogFilterOptions;
}

export interface LogFilterOptions {
  pick?: string[];
  omit?: FilterFieldConfig[];
  filterMode?: FilterMode;
  filterReplacement?: string;
}

export interface FormatterOptions extends LogFilterOptions {
  maxDepth?: number;
  filterFields?: FilterFieldConfig[];
  globalFilterMode?: FilterMode;
  globalFilterReplacement?: string;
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
  filterFields?: FilterFieldConfig[];
  filterMode?: FilterMode;
  filterReplacement?: string;
};
