import Formatter from './formatter';
import Styler from './styler';
import type { GlobalConfig, LogLevel, LoggerOptions, DedupConfig, DedupEntry, LogFilterOptions, FilterFieldConfig, FilterMode } from './types';
import namespaceMatcher from './namespace-matcher';
import { DEFAULT_NAMESPACE, DEFAULT_DEDUP_CONFIG } from './constants';
import DedupHasher from './dedup-hasher';

let globalConfig: GlobalConfig = {};

function configure(options: GlobalConfig): void {
  globalConfig = { ...globalConfig, ...options };
}

class Logger {
  private _namespace: string;
  private _level: LogLevel = 'debug';
  private _maxDepth: number;
  private _dedupConfig: DedupConfig;
  private _dedupBuffer: Map<string, DedupEntry> = new Map();

  // Temporary filter options that reset after each log
  private _tempFilterOptions: LogFilterOptions = {};

  constructor(options: LoggerOptions = {}) {
    this._namespace = options.namespace ?? DEFAULT_NAMESPACE;
    this._level = options.level ?? globalConfig.level ?? 'debug';
    this._maxDepth = options.maxDepth ?? globalConfig.maxDepth ?? 10;

    // Merge dedup config: instance options > global config > defaults
    this._dedupConfig = {
      ...DEFAULT_DEDUP_CONFIG,
      ...(globalConfig.dedup || {}),
      ...(options.dedup || {}),
    };
  }

  debug(message: string, ...args: unknown[]): this {
    this.log('debug', message, ...args);
    return this;
  }

  info(message: string, ...args: unknown[]): this {
    this.log('info', message, ...args);
    return this;
  }

  warn(message: string, ...args: unknown[]): this {
    this.log('warn', message, ...args);
    return this;
  }

  error(message: string, ...args: unknown[]): this {
    this.log('error', message, ...args);
    return this;
  }

  setLevel(level: LogLevel): void {
    this._level = level;
  }

  maxDepth(maxDepth: number): this {
    this._maxDepth = maxDepth;
    return this;
  }

  /**
   * Pick only specific fields to log (whitelist approach)
   * Supports dot notation for nested fields: 'user.name', 'user.email'
   * Supports wildcards: 'user.*' matches all fields under user
   */
  pick(fields: string[]): this {
    this._tempFilterOptions.pick = fields;
    return this;
  }

  /**
   * Omit specific fields from logging (blacklist approach)
   * Supports strings, regex patterns, and predicate functions
   */
  omit(fields: FilterFieldConfig[]): this {
    this._tempFilterOptions.omit = fields;
    return this;
  }

  /**
   * Set filter mode for per-log filtering
   * - 'redact': Replace with custom string (default: '***REDACTED***')
   * - 'hide': Remove field completely
   * - 'type': Show type info like '[string]', '[Array(3)]'
   * - 'length': Show length info like '[8 chars]', '[3 items]'
   */
  filterMode(mode: FilterMode, replacement?: string): this {
    this._tempFilterOptions.filterMode = mode;
    if (replacement !== undefined) {
      this._tempFilterOptions.filterReplacement = replacement;
    }
    return this;
  }

  dedup(enabled: boolean = true): this {
    this._dedupConfig.enabled = enabled;
    return this;
  }

  flushDedup(): this {
    const keys = Array.from(this._dedupBuffer.keys());
    keys.forEach(key => this.flushDedupEntry(key));
    return this;
  }

  private getLevelPriority(level: LogLevel): number {
    const priorities: Record<LogLevel, number> = {
      debug: 0,
      info: 1,
      warn: 2,
      error: 3,
      none: 4,
    };
    return priorities[level];
  }

  private log(level: LogLevel, message: string, ...args: unknown[]): void {
    // show/hide
    if (!namespaceMatcher.matches(this._namespace, globalConfig.namespaces)) {
      return;
    }
    // Check activeLevels first (if configured), otherwise fall back to level priority
    if (globalConfig.activeLevels !== undefined) {
      if (!globalConfig.activeLevels.includes(level)) {
        return;
      }
    }
    else if (this.getLevelPriority(this._level) > this.getLevelPriority(level)) {
      return;
    }

    // Capture filter options before they get reset
    const filterOptions = { ...this._tempFilterOptions };

    // Reset immediately to prevent interference between logs
    this._tempFilterOptions = {};

    // Route to dedup or immediate logging
    if (this._dedupConfig.enabled) {
      this.logWithDedup(level, message, filterOptions, ...args);
    }
    else {
      this.logImmediate(level, message, filterOptions, ...args);
    }
  }

  private logWithDedup(level: LogLevel, message: string, filterOptions: LogFilterOptions, ...args: unknown[]): void {
    const key = DedupHasher.generateKey(level, message, args);
    const existing = this._dedupBuffer.get(key);
    const now = Date.now();

    if (existing) {
      // Update existing entry
      existing.count++;
      existing.lastTimestamp = now;
      existing.args = args; // Keep latest args
      existing.filterOptions = filterOptions; // Keep latest filter options

      // Clear existing timeout
      if (existing.flushTimeoutId !== undefined) {
        clearTimeout(existing.flushTimeoutId);
      }

      // Schedule new flush
      existing.flushTimeoutId = setTimeout(() => {
        this.flushDedupEntry(key);
      }, this._dedupConfig.flushInterval) as unknown as number;
    }
    else {
      // Create new entry
      const entry: DedupEntry = {
        key,
        level,
        message,
        args,
        count: 1,
        firstTimestamp: now,
        lastTimestamp: now,
        filterOptions,
      };

      this._dedupBuffer.set(key, entry);

      // Schedule flush
      entry.flushTimeoutId = setTimeout(() => {
        this.flushDedupEntry(key);
      }, this._dedupConfig.flushInterval) as unknown as number;
    }
  }

  private flushDedupEntry(key: string): void {
    const entry = this._dedupBuffer.get(key);
    if (!entry) return;

    // Format message with count and timestamps if > 1
    let displayMessage = entry.message;
    if (entry.count > 1) {
      const firstTime = this.formatTimestamp(entry.firstTimestamp);
      const lastTime = this.formatTimestamp(entry.lastTimestamp);
      displayMessage = `${entry.message} (x${entry.count}, ${firstTime} → ${lastTime})`;
    }

    // Log immediately with formatted message and original filter options
    this.logImmediate(entry.level, displayMessage, entry.filterOptions || {}, ...entry.args);

    // Remove from buffer
    this._dedupBuffer.delete(key);
  }

  private formatTimestamp(timestamp: number): string {
    const date = new Date(timestamp);
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    const milliseconds = String(date.getMilliseconds()).padStart(3, '0');
    return `${hours}:${minutes}:${seconds}.${milliseconds}`;
  }

  private logImmediate(level: LogLevel, message: string, filterOptions: LogFilterOptions, ...args: unknown[]): void {
    // format data with merged filter options
    // Global filterFields are always applied, per-log pick/omit override for specific logs
    const formattedObject = Formatter.formatObj(args, {
      maxDepth: this._maxDepth,
      // Global filter fields (always applied for security)
      filterFields: globalConfig.filterFields,
      globalFilterMode: globalConfig.filterMode,
      globalFilterReplacement: globalConfig.filterReplacement,
      // Per-log pick/omit (contextual filtering)
      pick: filterOptions.pick,
      omit: filterOptions.omit,
      filterMode: filterOptions.filterMode,
      filterReplacement: filterOptions.filterReplacement,
      // Error serialization config
      errorConfig: globalConfig.errorSerialization,
    });

    const formattedMessage = formattedObject ? `${message} ${formattedObject}` : message;

    // style data
    const { logMessage, logStyles } = Styler.style({
      namespace: this._namespace,
      level,
      location: '',
      formattedMessage,
    });

    switch (level) {
      case 'error':
        console.error(logMessage, ...logStyles);
        break;
      case 'warn':
        console.warn(logMessage, ...logStyles);
        break;
      case 'info':
        console.info(logMessage, ...logStyles);
        break;
      case 'debug':
        console.debug(logMessage, ...logStyles);
        break;
      default:
        console.log(logMessage, ...logStyles);
    }
  }
}

type Plslog = {
  (options?: LoggerOptions | string): Logger;
  configure(options: GlobalConfig): void;
};

const plslog = ((options: LoggerOptions | string = {}) => {
  // Normalize: if string, convert to object with namespace
  const normalizedOptions: LoggerOptions =
    typeof options === 'string'
      ? { namespace: options }
      : options;

  return new Logger(normalizedOptions);
}) as Plslog;

plslog.configure = configure;

export default plslog;