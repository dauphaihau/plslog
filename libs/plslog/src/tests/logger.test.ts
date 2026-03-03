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

  describe('namespace', () => {
    it('should set namespace via method chaining', () => {
      const logger = plslog().namespace('service:api');
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should change namespace dynamically', () => {
      const logger = plslog({ namespace: 'initial' });
      logger.debug('Message 1');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      logger.namespace('updated');
      logger.debug('Message 2');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(2);
    });

    it('should support method chaining', () => {
      const logger = plslog();
      const result = logger.namespace('test');
      expect(result).toBe(logger);
    });

    it('should work with chained logging', () => {
      const logger = plslog().namespace('api');
      logger.namespace('api').debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle namespaces with colons', () => {
      const logger = plslog().namespace('app:service:api');
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle empty string namespace', () => {
      const logger = plslog().namespace('');
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle special characters in namespace', () => {
      const logger = plslog().namespace('test-namespace_123');
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should work identically to constructor namespace', () => {
      const loggerMethod = plslog().namespace('test');
      const loggerConstructor = plslog({ namespace: 'test' });

      loggerMethod.debug('Method namespace');
      loggerConstructor.debug('Constructor namespace');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(2);
    });

    it('should work with namespace filtering', () => {
      plslog.configure({ namespaces: 'allowed' });
      const logger = plslog().namespace('allowed');
      logger.debug('Should log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      logger.namespace('blocked');
      logger.debug('Should not log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should work with conditional logging using namespace', () => {
      const logger = plslog().namespace('auth');
      logger.when(ctx => ctx.namespace === 'auth').debug('Should log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      logger.namespace('api');
      logger.when(ctx => ctx.namespace === 'auth').debug('Should not log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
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

  describe('configure() merge behavior', () => {
    it('should merge successive configure calls', () => {
      plslog.configure({ namespaces: '*' });
      plslog.configure({ level: 'warn' });

      const logger = plslog({ namespace: 'test' });
      logger.debug('Should not log');
      logger.warn('Should log');

      expect(consoleDebugSpy).not.toHaveBeenCalled();
      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    });

    it('should allow a later call to override an earlier value', () => {
      plslog.configure({ level: 'error' });
      plslog.configure({ level: 'debug' });

      const logger = plslog({ namespace: 'test' });
      logger.debug('Should log');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should preserve unrelated keys after a partial update', () => {
      plslog.configure({ namespaces: 'test', level: 'debug' });
      plslog.configure({ level: 'warn' }); // only update level

      const allowed = plslog({ namespace: 'test' });
      const blocked = plslog({ namespace: 'other' });

      allowed.warn('Should log');
      blocked.warn('Should not log - namespace filtered');

      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    });

    it('should pick up global config set before instance creation', () => {
      plslog.configure({ level: 'error' });
      const logger = plslog({ namespace: 'test' }); // created after configure

      logger.warn('Should not log');
      logger.error('Should log');

      expect(consoleWarnSpy).not.toHaveBeenCalled();
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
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

  describe('assert', () => {
    it('should log error when condition is false', () => {
      const logger = plslog({ namespace: 'test' });
      logger.assert(false, 'Assertion failed');
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    it('should not log when condition is true', () => {
      const logger = plslog({ namespace: 'test' });
      logger.assert(true, 'Should not log');
      expect(consoleErrorSpy).not.toHaveBeenCalled();
    });

    it('should log with additional arguments', () => {
      const logger = plslog({ namespace: 'test' });
      const obj = { value: 42 };
      logger.assert(false, 'Assertion failed', obj);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    it('should support method chaining', () => {
      const logger = plslog({ namespace: 'test' });
      const result = logger.assert(false, 'First');
      expect(result).toBe(logger);

      // Chain with other methods
      logger.assert(true, 'Skip').debug('Debug message');
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should respect namespace filtering', () => {
      plslog.configure({ namespaces: 'enabled' });
      const enabledLogger = plslog({ namespace: 'enabled' });
      const disabledLogger = plslog({ namespace: 'disabled' });

      enabledLogger.assert(false, 'Should log');
      disabledLogger.assert(false, 'Should not log');

      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    it('should respect level filtering', () => {
      const logger = plslog({ namespace: 'test', level: 'none' });
      logger.assert(false, 'Should not log - level none');
      expect(consoleErrorSpy).not.toHaveBeenCalled();
    });

    it('should work with conditional logging', () => {
      const logger = plslog({ namespace: 'test' });

      // Assert fails but condition prevents logging
      logger.when(false).assert(false, 'Should not log');
      expect(consoleErrorSpy).not.toHaveBeenCalled();

      // Assert passes, no error logged
      logger.when(true).assert(true, 'Should not log');
      expect(consoleErrorSpy).not.toHaveBeenCalled();

      // Assert fails and condition allows logging
      logger.when(true).assert(false, 'Should log');
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    it('should work with field filtering', () => {
      const logger = plslog({ namespace: 'test' });
      const data = { public: 'visible', secret: 'hidden' };

      logger
        .omit(['secret'])
        .assert(false, 'Assertion with filtering', data);

      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });

    it('should evaluate condition correctly', () => {
      const logger = plslog({ namespace: 'test' });

      // Truthy/falsy conditions
      logger.assert(1, 'Truthy - should not log');
      logger.assert(0, 'Falsy - should log');
      logger.assert('string', 'Truthy - should not log');
      logger.assert('', 'Falsy - should log');
      logger.assert(null, 'Falsy - should log');
      logger.assert(undefined, 'Falsy - should log');

      // Only 0, '', null, undefined are falsy
      expect(consoleErrorSpy).toHaveBeenCalledTimes(4);
    });

    it('should handle complex assertions', () => {
      const logger = plslog({ namespace: 'test' });

      const user = { id: 1, name: 'John' };
      logger.assert(user !== null, 'User should exist', user);
      expect(consoleErrorSpy).not.toHaveBeenCalled();

      const emptyArray: any[] = [];
      logger.assert(emptyArray.length > 0, 'Array should not be empty', emptyArray);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });
  });
});
