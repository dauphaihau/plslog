export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'none';

export type FilterMode = 'redact' | 'hide' | 'type' | 'length';

export type FilterFieldPredicate = (key: string, value: any, path: string[]) => boolean;

export type FilterFieldConfig = string | RegExp | FilterFieldPredicate;

export interface TruncateConfig {
  fields?: number;
  string?: number;
  array?: number;
}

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
  truncate?: TruncateConfig;
}

export interface ErrorSerializationConfig {
  includeStack?: boolean;      // Default: true
  stackFrameLimit?: number;    // Truncate stack traces (number of lines)
  includeCause?: boolean;      // Default: true
  maxCauseDepth?: number;      // Prevent infinite cause chains (default: 10)
  sanitizeStack?: boolean;     // Sanitize sensitive data from stack traces (default: false)
  sanitizePatterns?: RegExp[]; // Custom patterns to redact from stack traces
}

export interface FormatterOptions extends LogFilterOptions {
  maxDepth?: number;
  filterFields?: FilterFieldConfig[];
  globalFilterMode?: FilterMode;
  globalFilterReplacement?: string;
  errorConfig?: ErrorSerializationConfig;
}

export interface LoggerOptions {
  namespace?: string;
  level?: LogLevel;
  maxDepth?: number;
  dedup?: Partial<DedupConfig>;
  context?: Record<string, unknown>;
  truncate?: TruncateConfig;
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
  errorSerialization?: ErrorSerializationConfig;
  transports?: Transport[];
  truncate?: TruncateConfig;
};

export interface ConditionContext {
  namespace: string;
  level: LogLevel;
  [key: string]: unknown;
}

export type Condition = boolean | ((ctx: ConditionContext) => boolean);

export interface TransportEntry {
  namespace: string;
  level: LogLevel;
  message: string;
  args: unknown[];
  timestamp: number;
}

export interface Transport {
  write: (entry: TransportEntry) => void;
  levels?: LogLevel[];
}
