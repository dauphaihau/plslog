import Formatter from './formatter';
import Styler from './styler';
import type { GlobalConfig, LogLevel, LoggerOptions, DedupConfig, DedupEntry, LogFilterOptions, FilterFieldConfig, FilterMode, Condition, ConditionContext, TransportEntry, TruncateConfig } from './types';
import namespaceMatcher from './namespace-matcher';
import { DEFAULT_NAMESPACE, DEFAULT_DEDUP_CONFIG } from './constants';
import DedupHasher from './dedup-hasher';

let globalConfig: GlobalConfig = {};

// Module-level constant to avoid recreating on every log call
const LEVEL_PRIORITIES: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
  none: 4,
};

function configure(options: GlobalConfig): void {
  globalConfig = { ...globalConfig, ...options };
}

class Logger {
  private _namespace: string;
  private _level: LogLevel = 'debug';
  private _maxDepth: number;
  private _truncateConfig?: TruncateConfig;
  private _dedupConfig: DedupConfig;
  private _dedupBuffer: Map<string, DedupEntry> = new Map();

  // Temporary filter options that reset after each log
  private _tempFilterOptions: LogFilterOptions = {};

  // Custom context for conditional logging
  private _context: Record<string, unknown> = {};

  // Temporary conditions that reset after each log
  private _tempConditions: Condition[] = [];

  constructor(options: LoggerOptions = {}) {
    this._namespace = options.namespace ?? DEFAULT_NAMESPACE;
    this._level = options.level ?? globalConfig.level ?? 'debug';
    this._maxDepth = options.maxDepth ?? globalConfig.maxDepth ?? 10;
    this._truncateConfig = options.truncate;
    this._context = options.context ?? {};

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

  /**
   * Assert that a condition is truthy. Logs an error if the condition is falsy.
   * Similar to console.assert() but integrates with plslog's features.
   * Uses JavaScript truthiness - falsy values: false, 0, '', null, undefined, NaN
   *
   * @param condition - The condition to assert (uses JavaScript truthiness)
   * @param message - Error message to log if assertion fails
   * @param args - Additional arguments to log
   * @returns this for chaining
   *
   * @example
   * logger.assert(user !== null, 'User should not be null', user);
   * logger.assert(count > 0, 'Count must be positive', { count });
   * logger.assert(data, 'Data is required'); // Checks if data is truthy
   */
  assert(condition: unknown, message: string, ...args: unknown[]): this {
    if (!condition) {
      this.log('error', message, ...args);
    }
    else {
      // No-op path: still reset temp state to prevent leaks
      this._tempConditions = [];
      this._tempFilterOptions = {};
    }
    return this;
  }

  setLevel(level: LogLevel): void {
    this._level = level;
  }

  /**
   * Set the namespace for this logger instance
   * Returns this for method chaining
   *
   * @param namespace - The namespace string (e.g., 'service:api', 'component')
   * @returns this for chaining
   *
   * @example
   * const log = logger().namespace('service:api');
   * log.debug('Message'); // Logs with namespace 'service:api'
   *
   * // Can also be called after instantiation
   * const log2 = logger();
   * log2.namespace('component').debug('Message');
   */
  namespace(namespace: string): this {
    this._namespace = namespace;
    return this;
  }

  maxDepth(maxDepth: number): this {
    this._maxDepth = maxDepth;
    return this;
  }

  /**
   * Truncate large objects/arrays/strings before logging.
   * Accepts a number (shorthand for fields limit) or a config object.
   *
   * @param config - Max field count (number) or { fields, string, array } limits
   * @returns this for chaining
   *
   * @example
   * // Limit to 5 fields per object
   * logger.truncate(5).debug('User', user);
   *
   * // Fine-grained control
   * logger.truncate({ fields: 5, string: 80, array: 3 }).debug('Order', order);
   */
  truncate(config: number | TruncateConfig): this {
    this._tempFilterOptions.truncate = typeof config === 'number'
      ? { fields: config }
      : config;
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

  once(enabled: boolean = true): this {
    this._dedupConfig.enabled = enabled;
    return this;
  }

  flushDedup(): this {
    const keys = Array.from(this._dedupBuffer.keys());
    keys.forEach(key => this.flushDedupEntry(key));
    return this;
  }

  /**
   * Execute log only if condition is true
   * Supports boolean values or predicate functions
   * Multiple when() calls are AND-ed together
   *
   * @example
   * // Boolean condition
   * logger.when(isDev).debug('Dev only');
   *
   * // Predicate with context
   * logger.when(ctx => ctx.namespace === 'auth').debug('Auth log');
   *
   * // Chaining (both must be true)
   * logger
   *   .when(ctx => ctx.level === 'debug')
   *   .when(isDevMode)
   *   .debug('Conditional');
   */
  when(condition: Condition): this {
    this._tempConditions.push(condition);
    return this;
  }

  /**
   * Execute log only if condition is false (inverse of when)
   * Supports boolean values or predicate functions
   *
   * @example
   * // Boolean condition
   * logger.unless(isProd).debug('Not in production');
   *
   * // Predicate with context
   * logger.unless(ctx => ctx.level === 'error').info('Non-error log');
   */
  unless(condition: Condition): this {
    // Negate the condition
    if (typeof condition === 'function') {
      this._tempConditions.push((ctx) => !condition(ctx));
    }
    else {
      this._tempConditions.push(!condition);
    }
    return this;
  }

  private getLevelPriority(level: LogLevel): number {
    return LEVEL_PRIORITIES[level];
  }

  private log(level: LogLevel, message: string, ...args: unknown[]): void {
    // Evaluate conditions first (before any other checks)
    if (this._tempConditions.length > 0) {
      // Build context with namespace, level, and custom properties
      const ctx: ConditionContext = {
        namespace: this._namespace,
        level,
        ...this._context,
      };

      // Evaluate all conditions (AND logic - all must be true)
      const conditionsMet = this._tempConditions.every(condition =>
        typeof condition === 'function' ? condition(ctx) : condition
      );

      // Reset conditions immediately (prevent state leaks)
      this._tempConditions = [];

      // If conditions not met, skip logging
      if (!conditionsMet) {
        // Also reset filter options to prevent state leaks
        this._tempFilterOptions = {};
        return;
      }
    }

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

    // Move filter options instead of copying (avoid shallow copy allocation)
    const filterOptions = this._tempFilterOptions;

    // Reset immediately to prevent interference between logs
    this._tempFilterOptions = {};

    // Capture timestamp at call time (before any buffering)
    const timestamp = Date.now();

    // Route to dedup or immediate logging
    if (this._dedupConfig.enabled) {
      this.logWithDedup(level, message, filterOptions, timestamp, ...args);
    }
    else {
      this.logImmediate(level, message, filterOptions, timestamp, ...args);
    }
  }

  private logWithDedup(level: LogLevel, message: string, filterOptions: LogFilterOptions, timestamp: number, ...args: unknown[]): void {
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
        firstTimestamp: timestamp,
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
    this.logImmediate(entry.level, displayMessage, entry.filterOptions || {}, entry.firstTimestamp, ...entry.args);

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

  private logImmediate(level: LogLevel, message: string, filterOptions: LogFilterOptions, timestamp: number, ...args: unknown[]): void {
    // Dispatch to transports before console output (raw args, not formatted)
    const transports = globalConfig.transports;
    if (transports && transports.length > 0) {
      const entry: TransportEntry = { namespace: this._namespace, level, message, args, timestamp };
      for (const transport of transports) {
        if (!transport.levels || transport.levels.includes(level)) {
          try {
            transport.write(entry);
          }
          catch {
            // swallowed: transport errors must never crash the logger
          }
        }
      }
    }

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
      // Truncation: per-log > instance > global
      truncate: filterOptions.truncate ?? this._truncateConfig ?? globalConfig.truncate,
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