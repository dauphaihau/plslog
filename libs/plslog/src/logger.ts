import Formatter from './formatter';
import Styler from './styler';
import type { GlobalConfig, LogLevel, LoggerOptions } from './types';
import namespaceMatcher from './namespace-matcher';
import { DEFAULT_NAMESPACE } from './constants';

let globalConfig: GlobalConfig = {};

function configure(options: GlobalConfig): void {
  globalConfig = { ...globalConfig, ...options };
}

class Logger {
  private _namespace: string;
  private _level: LogLevel = 'debug';
  private _maxDepth: number;

  constructor(options: LoggerOptions = {}) {
    this._namespace = options.namespace ?? DEFAULT_NAMESPACE;
    this._level = options.level ?? globalConfig.level ?? 'debug';
    this._maxDepth = options.maxDepth ?? globalConfig.maxDepth ?? 10;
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

    // format data
    const formattedObject = Formatter.formatObj(args, {
      maxDepth: this._maxDepth,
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