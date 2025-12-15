import {
  describe, it, expect, vi, beforeEach, afterEach
} from 'vitest';
import plslog from '../logger';

describe('Logger', () => {
  let consoleDebugSpy: ReturnType<typeof vi.spyOn>;
  let consoleInfoSpy: ReturnType<typeof vi.spyOn>;
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // Mock console methods
    consoleDebugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});
    consoleInfoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    // Reset global config completely and enable all namespaces for testing
    // Note: configure merges config, so we explicitly set level to 'debug' to allow all logs
    plslog.configure({ namespaces: '*', level: 'debug' });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('basic logging', () => {
    it('should create a logger instance', () => {
      const logger = plslog();
      expect(logger).toBeDefined();
    });

    it('should log debug messages', () => {
      const logger = plslog({ namespace: 'test' });
      logger.debug('Debug message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should log info messages', () => {
      const logger = plslog({ namespace: 'test' });
      logger.info('Info message');
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
    });

    it('should log warn messages', () => {
      const logger = plslog({ namespace: 'test' });
      logger.warn('Warn message');
      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    });

    it('should log error messages', () => {
      const logger = plslog({ namespace: 'test' });
      logger.error('Error message');
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    it('should support method chaining', () => {
      const logger = plslog({ namespace: 'test' });
      logger.debug('Message 1').info('Message 2').warn('Message 3');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('string namespace shorthand', () => {
    it('should create a logger instance with string namespace', () => {
      const logger = plslog('test');
      expect(logger).toBeDefined();
    });

    it('should log messages with string namespace', () => {
      const logger = plslog('service:api');
      logger.debug('Debug message');
      logger.info('Info message');
      logger.warn('Warn message');
      logger.error('Error message');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    it('should work identically to object syntax', () => {
      const loggerString = plslog('test');
      const loggerObject = plslog({ namespace: 'test' });

      loggerString.debug('String namespace');
      loggerObject.debug('Object namespace');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(2);
    });

    it('should handle namespaces with colons', () => {
      const logger = plslog('app:service:api');
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle empty string namespace', () => {
      const logger = plslog('');
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle special characters in namespace', () => {
      const logger = plslog('test-namespace_123');
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should support method chaining with string namespace', () => {
      const logger = plslog('test');
      logger.debug('Message 1').info('Message 2').warn('Message 3');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    });

    it('should work with no arguments (backward compatibility)', () => {
      const logger = plslog();
      expect(logger).toBeDefined();
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should work with empty object (backward compatibility)', () => {
      const logger = plslog({});
      expect(logger).toBeDefined();
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('level filtering', () => {
    it('should not log debug when level is info', () => {
      const logger = plslog({ namespace: 'test', level: 'info' });
      logger.debug('Debug message');
      expect(consoleDebugSpy).not.toHaveBeenCalled();
    });

    it('should log info when level is info', () => {
      const logger = plslog({ namespace: 'test', level: 'info' });
      logger.info('Info message');
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
    });

    it('should log warn and error when level is warn', () => {
      const logger = plslog({ namespace: 'test', level: 'warn' });
      logger.debug('Debug message');
      logger.info('Info message');
      logger.warn('Warn message');
      logger.error('Error message');

      expect(consoleDebugSpy).not.toHaveBeenCalled();
      expect(consoleInfoSpy).not.toHaveBeenCalled();
      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    it('should only log error when level is error', () => {
      const logger = plslog({ namespace: 'test', level: 'error' });
      logger.debug('Debug message');
      logger.info('Info message');
      logger.warn('Warn message');
      logger.error('Error message');

      expect(consoleDebugSpy).not.toHaveBeenCalled();
      expect(consoleInfoSpy).not.toHaveBeenCalled();
      expect(consoleWarnSpy).not.toHaveBeenCalled();
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    it('should respect level filtering with string namespace', () => {
      // String namespace doesn't support level, but should use global/default level
      const logger = plslog('test');
      logger.debug('Debug message');
      logger.info('Info message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('setLevel', () => {
    it('should change log level dynamically', () => {
      const logger = plslog({ namespace: 'test', level: 'debug' });
      logger.debug('Debug message 1');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      logger.setLevel('warn');
      logger.debug('Debug message 2');
      logger.info('Info message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).not.toHaveBeenCalled();
    });
  });

  describe('maxDepth', () => {
    it('should support maxDepth method chaining', () => {
      const logger = plslog({ namespace: 'test' });
      const result = logger.maxDepth(5);
      expect(result).toBe(logger);
    });
  });

  describe('configure', () => {
    it('should configure global level', () => {
      plslog.configure({ level: 'warn' });
      const logger = plslog({ namespace: 'test' });

      logger.debug('Debug message');
      logger.info('Info message');
      logger.warn('Warn message');

      expect(consoleDebugSpy).not.toHaveBeenCalled();
      expect(consoleInfoSpy).not.toHaveBeenCalled();
      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    });

    it('should allow instance level to override global level', () => {
      plslog.configure({ level: 'warn' });
      const logger = plslog({ namespace: 'test', level: 'debug' });

      logger.debug('Debug message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('with arguments', () => {
    it('should log with additional arguments', () => {
      const logger = plslog({ namespace: 'test' });
      logger.info('Message', { key: 'value' }, 123);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle empty arguments', () => {
      const logger = plslog({ namespace: 'test' });
      logger.info('Message');
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
    });
  });
});
