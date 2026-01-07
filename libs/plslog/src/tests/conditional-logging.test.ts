import {
  describe, it, expect, vi, beforeEach, afterEach
} from 'vitest';
import plslog from '../logger';

describe('Conditional Logging (when/unless)', () => {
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

    // Reset global config
    plslog.configure({ namespaces: '*', level: 'debug' });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('when() with boolean conditions', () => {
    it('should log when condition is true', () => {
      const logger = plslog({ namespace: 'test' });
      logger.when(true).debug('Should log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should not log when condition is false', () => {
      const logger = plslog({ namespace: 'test' });
      logger.when(false).debug('Should not log');
      expect(consoleDebugSpy).not.toHaveBeenCalled();
    });

    it('should work with info level', () => {
      const logger = plslog({ namespace: 'test' });
      logger.when(true).info('Info message');
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);

      logger.when(false).info('Should not log');
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
    });

    it('should work with warn level', () => {
      const logger = plslog({ namespace: 'test' });
      logger.when(true).warn('Warn message');
      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    });

    it('should work with error level', () => {
      const logger = plslog({ namespace: 'test' });
      logger.when(true).error('Error message');
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('unless() with boolean conditions', () => {
    it('should log when condition is false', () => {
      const logger = plslog({ namespace: 'test' });
      logger.unless(false).debug('Should log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should not log when condition is true', () => {
      const logger = plslog({ namespace: 'test' });
      logger.unless(true).debug('Should not log');
      expect(consoleDebugSpy).not.toHaveBeenCalled();
    });

    it('should work with multiple log levels', () => {
      const logger = plslog({ namespace: 'test' });

      logger.unless(false).debug('Debug');
      logger.unless(false).info('Info');
      logger.unless(false).warn('Warn');
      logger.unless(false).error('Error');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('when() with predicate functions', () => {
    it('should evaluate predicate with context containing namespace', () => {
      const logger = plslog({ namespace: 'auth' });

      logger.when(ctx => ctx.namespace === 'auth').debug('Should log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      logger.when(ctx => ctx.namespace === 'api').debug('Should not log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should evaluate predicate with context containing level', () => {
      const logger = plslog({ namespace: 'test' });

      logger.when(ctx => ctx.level === 'debug').debug('Debug level');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      logger.when(ctx => ctx.level === 'debug').info('Info level');
      expect(consoleInfoSpy).not.toHaveBeenCalled();
    });

    it('should evaluate predicate with custom context properties', () => {
      const logger = plslog({
        namespace: 'test',
        context: { env: 'dev', feature: 'enabled' }
      });

      logger.when(ctx => ctx.env === 'dev').debug('Dev environment');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      logger.when(ctx => ctx.feature === 'enabled').info('Feature enabled');
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);

      logger.when(ctx => ctx.env === 'prod').warn('Should not log');
      expect(consoleWarnSpy).not.toHaveBeenCalled();
    });

    it('should handle complex predicates', () => {
      const logger = plslog({
        namespace: 'api',
        context: { env: 'dev', debug: true }
      });

      logger.when(ctx =>
        ctx.namespace === 'api' && ctx.env === 'dev' && ctx.debug === true
      ).debug('Complex condition met');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('unless() with predicate functions', () => {
    it('should negate predicate result', () => {
      const logger = plslog({ namespace: 'test' });

      logger.unless(ctx => ctx.namespace === 'other').debug('Should log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      logger.unless(ctx => ctx.namespace === 'test').debug('Should not log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should work with custom context properties', () => {
      const logger = plslog({
        namespace: 'test',
        context: { env: 'dev' }
      });

      logger.unless(ctx => ctx.env === 'prod').debug('Not production');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      logger.unless(ctx => ctx.env === 'dev').debug('Should not log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('chaining multiple conditions', () => {
    it('should AND multiple when() calls together', () => {
      const logger = plslog({ namespace: 'test' });

      // Both conditions true
      logger
        .when(true)
        .when(true)
        .debug('Should log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      // First true, second false
      logger
        .when(true)
        .when(false)
        .debug('Should not log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      // First false, second true
      logger
        .when(false)
        .when(true)
        .debug('Should not log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should chain predicates correctly', () => {
      const logger = plslog({
        namespace: 'auth',
        context: { env: 'dev' }
      });

      logger
        .when(ctx => ctx.namespace === 'auth')
        .when(ctx => ctx.env === 'dev')
        .debug('Both conditions met');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      logger
        .when(ctx => ctx.namespace === 'auth')
        .when(ctx => ctx.env === 'prod')
        .debug('Should not log');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should mix when() and unless()', () => {
      const logger = plslog({
        namespace: 'test',
        context: { env: 'dev' }
      });

      logger
        .when(ctx => ctx.namespace === 'test')
        .unless(ctx => ctx.env === 'prod')
        .debug('Test and not prod');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should support long chains', () => {
      const logger = plslog({
        namespace: 'app',
        context: { env: 'dev', feature: 'enabled', debug: true }
      });

      logger
        .when(ctx => ctx.namespace === 'app')
        .when(ctx => ctx.env === 'dev')
        .when(ctx => ctx.feature === 'enabled')
        .unless(ctx => ctx.debug === false)
        .debug('All conditions met');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('closures with external state', () => {
    it('should allow capturing external variables', () => {
      const logger = plslog({ namespace: 'test' });
      const isDev = true;
      const isProd = false;

      logger.when(() => isDev).debug('Dev mode');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      logger.when(() => isProd).debug('Should not log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should combine closures with context', () => {
      const logger = plslog({
        namespace: 'api',
        context: { version: 2 }
      });
      const isDev = true;

      logger.when(ctx => ctx.namespace === 'api' && isDev).debug('API in dev');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should capture complex external state', () => {
      const logger = plslog({ namespace: 'test' });
      const config = { environment: 'dev', debug: true };

      logger
        .when(() => config.environment === 'dev')
        .when(() => config.debug)
        .debug('Config-based logging');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('state management', () => {
    it('should reset conditions after each log', () => {
      const logger = plslog({ namespace: 'test' });

      logger.when(false).debug('First - should not log');
      expect(consoleDebugSpy).not.toHaveBeenCalled();

      logger.debug('Second - should log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should not leak conditions to next log', () => {
      const logger = plslog({ namespace: 'test' });

      logger.when(true).debug('First');
      logger.debug('Second - no condition');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(2);
    });

    it('should reset filter options when conditions fail', () => {
      const logger = plslog({ namespace: 'test' });

      // Condition fails, filter should not leak
      logger.when(false).pick(['name']).debug('Should not log');

      // This should show all fields (pick not leaked)
      logger.debug('Show all', { name: 'John', age: 30 });

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should work correctly with multiple loggers', () => {
      const logger1 = plslog({ namespace: 'logger1', context: { id: 1 } });
      const logger2 = plslog({ namespace: 'logger2', context: { id: 2 } });

      logger1.when(ctx => ctx.id === 1).debug('Logger 1');
      logger2.when(ctx => ctx.id === 2).info('Logger 2');
      logger1.when(ctx => ctx.id === 2).debug('Should not log');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('integration with existing features', () => {
    it('should work with pick() filter', () => {
      const logger = plslog({ namespace: 'test' });

      logger
        .when(true)
        .pick(['name'])
        .debug('User', { name: 'John', age: 30 });

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should work with omit() filter', () => {
      const logger = plslog({ namespace: 'test' });

      logger
        .when(true)
        .omit(['password'])
        .info('Login', { username: 'john', password: 'secret' });

      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
    });

    it('should work with filterMode()', () => {
      const logger = plslog({ namespace: 'test' });

      logger
        .when(true)
        .omit(['secret'])
        .filterMode('redact')
        .warn('Data', { public: 'visible', secret: 'hidden' });

      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    });

    it('should work with maxDepth()', () => {
      const logger = plslog({ namespace: 'test' });

      logger
        .when(true)
        .maxDepth(2)
        .debug('Nested', { a: { b: { c: 'deep' } } });

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should work with namespace filtering', () => {
      plslog.configure({ namespaces: 'enabled' });

      const logger1 = plslog({ namespace: 'enabled' });
      const logger2 = plslog({ namespace: 'disabled' });

      logger1.when(true).debug('Should log');
      logger2.when(true).debug('Should not log - namespace filtered');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should work with level filtering', () => {
      const logger = plslog({ namespace: 'test', level: 'warn' });

      logger.when(true).debug('Should not log - level filtered');
      logger.when(true).warn('Should log');

      expect(consoleDebugSpy).not.toHaveBeenCalled();
      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('edge cases', () => {
    it('should log normally when no conditions are set', () => {
      const logger = plslog({ namespace: 'test' });
      logger.debug('No conditions');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle empty context object', () => {
      const logger = plslog({ namespace: 'test', context: {} });
      logger.when(ctx => ctx.namespace === 'test').debug('Empty context');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle undefined context properties', () => {
      const logger = plslog({ namespace: 'test' });
      logger.when(ctx => (ctx as any).nonexistent === undefined).debug('Undefined prop');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle predicate that returns non-boolean', () => {
      const logger = plslog({ namespace: 'test' });

      // Truthy value
      logger.when(() => 'truthy' as any).debug('Should log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      // Falsy value
      logger.when(() => '' as any).debug('Should not log');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle method chaining with other features', () => {
      const logger = plslog({
        namespace: 'test',
        context: { env: 'dev' }
      });

      logger
        .when(ctx => ctx.env === 'dev')
        .pick(['user'])
        .maxDepth(3)
        .filterMode('hide')
        .debug('Chain all features', { user: 'John', secret: 'hidden' });

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });
  });
});
