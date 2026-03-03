import {
  describe, it, expect, vi, beforeEach, afterEach
} from 'vitest';
import plslog from '../logger';
import { DEFAULT_NAMESPACE } from '../constants';

describe('Namespace Filtering', () => {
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

    // Reset global config to empty (no namespace filter)
    plslog.configure({ level: 'debug' });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    // Reset global config
    plslog.configure({ namespaces: undefined, level: 'debug' });
  });

  describe('no global config (allow all)', () => {
    it('should log when logger has no namespace (uses default)', () => {
      const logger = plslog();
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should log when logger has custom namespace', () => {
      const logger = plslog({ namespace: 'app:chat' });
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should log for any namespace when no filter is set', () => {
      const logger1 = plslog({ namespace: 'app:db' });
      const logger2 = plslog({ namespace: 'app:api' });
      const logger3 = plslog({ namespace: 'other:namespace' });

      logger1.debug('Message 1');
      logger2.info('Message 2');
      logger3.warn('Message 3');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('wildcard patterns', () => {
    it('should log default namespace when global config is app:*', () => {
      plslog.configure({ namespaces: 'app:*', level: 'debug' });
      const logger = plslog(); // Uses default namespace 'app'
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should log namespace matching wildcard pattern app:*', () => {
      plslog.configure({ namespaces: 'app:*', level: 'debug' });
      const logger = plslog({ namespace: 'app:chat' });
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should log multiple namespaces matching wildcard', () => {
      plslog.configure({ namespaces: 'app:*', level: 'debug' });
      const logger1 = plslog({ namespace: 'app:chat' });
      const logger2 = plslog({ namespace: 'app:db' });
      const logger3 = plslog({ namespace: 'app:api:users' });

      logger1.debug('Message 1');
      logger2.info('Message 2');
      logger3.warn('Message 3');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    });

    it('should not log namespace not matching wildcard pattern', () => {
      plslog.configure({ namespaces: 'app:*', level: 'debug' });
      const logger = plslog({ namespace: 'other:namespace' });
      logger.debug('Message');
      expect(consoleDebugSpy).not.toHaveBeenCalled();
    });

    it('should handle wildcard at start of pattern', () => {
      plslog.configure({ namespaces: '*:chat', level: 'debug' });
      const logger = plslog({ namespace: 'app:chat' });
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('exact match patterns', () => {
    it('should not log default namespace when global config is app:chat', () => {
      plslog.configure({ namespaces: 'app:chat', level: 'debug' });
      const logger = plslog(); // Uses default namespace 'app'
      logger.debug('Message');
      expect(consoleDebugSpy).not.toHaveBeenCalled();
    });

    it('should log when namespace exactly matches pattern', () => {
      plslog.configure({ namespaces: 'app:chat', level: 'debug' });
      const logger = plslog({ namespace: 'app:chat' });
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should not log when namespace does not match exact pattern', () => {
      plslog.configure({ namespaces: 'app:chat', level: 'debug' });
      const logger = plslog({ namespace: 'app:db' });
      logger.debug('Message');
      expect(consoleDebugSpy).not.toHaveBeenCalled();
    });
  });

  describe('multiple patterns', () => {
    it('should log when namespace matches any pattern in comma-separated list', () => {
      plslog.configure({ namespaces: 'app:chat,app:db', level: 'debug' });
      const logger1 = plslog({ namespace: 'app:chat' });
      const logger2 = plslog({ namespace: 'app:db' });

      logger1.debug('Message 1');
      logger2.info('Message 2');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
    });

    it('should not log when namespace matches none of the patterns', () => {
      plslog.configure({ namespaces: 'app:chat,app:db', level: 'debug' });
      const logger = plslog({ namespace: 'app:api' });
      logger.debug('Message');
      expect(consoleDebugSpy).not.toHaveBeenCalled();
    });

    it('should handle mixed wildcard and exact patterns', () => {
      plslog.configure({ namespaces: 'app:chat,other:*', level: 'debug' });
      const logger1 = plslog({ namespace: 'app:chat' });
      const logger2 = plslog({ namespace: 'other:namespace' });
      const logger3 = plslog({ namespace: 'app:db' });

      logger1.debug('Message 1');
      logger2.info('Message 2');
      logger3.warn('Message 3');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
      expect(consoleWarnSpy).not.toHaveBeenCalled();
    });
  });

  describe('negation patterns', () => {
    it('should not log namespace that matches negation pattern', () => {
      plslog.configure({ namespaces: 'app:*,-app:db', level: 'debug' });
      const logger1 = plslog({ namespace: 'app:chat' });
      const logger2 = plslog({ namespace: 'app:db' });

      logger1.debug('Message 1');
      logger2.info('Message 2');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).not.toHaveBeenCalled();
    });

    it('should log namespace that does not match negation pattern', () => {
      plslog.configure({ namespaces: 'app:*,-app:db', level: 'debug' });
      const logger = plslog({ namespace: 'app:chat' });
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle negation with prefix matching', () => {
      plslog.configure({ namespaces: 'app:*,-app:db:*', level: 'debug' });
      const logger1 = plslog({ namespace: 'app:chat' });
      const logger2 = plslog({ namespace: 'app:db:query' });
      const logger3 = plslog({ namespace: 'app:db' });

      logger1.debug('Message 1');
      logger2.info('Message 2');
      logger3.warn('Message 3');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).not.toHaveBeenCalled();
      expect(consoleWarnSpy).not.toHaveBeenCalled();
    });
  });

  describe('universal wildcard', () => {
    it('should log all namespaces when pattern is *', () => {
      plslog.configure({ namespaces: '*', level: 'debug' });
      const logger1 = plslog({ namespace: 'app:chat' });
      const logger2 = plslog({ namespace: 'other:namespace' });
      const logger3 = plslog(); // Default namespace

      logger1.debug('Message 1');
      logger2.info('Message 2');
      logger3.warn('Message 3');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('namespace normalization', () => {
    it('should handle trailing colons in namespace', () => {
      plslog.configure({ namespaces: 'app:chat', level: 'debug' });
      const logger = plslog({ namespace: 'app:chat:' });
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle trailing colons in pattern', () => {
      plslog.configure({ namespaces: 'app:chat:', level: 'debug' });
      const logger = plslog({ namespace: 'app:chat' });
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle multiple trailing colons', () => {
      plslog.configure({ namespaces: 'app:chat::', level: 'debug' });
      const logger = plslog({ namespace: 'app:chat' });
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('edge cases', () => {
    it('should handle empty string namespace pattern', () => {
      plslog.configure({ namespaces: '', level: 'debug' });
      const logger = plslog({ namespace: 'app:chat' });
      logger.debug('Message');
      // Empty string means no filter, so should log
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle whitespace in patterns', () => {
      plslog.configure({ namespaces: ' app:chat , app:db ', level: 'debug' });
      const logger1 = plslog({ namespace: 'app:chat' });
      const logger2 = plslog({ namespace: 'app:db' });

      logger1.debug('Message 1');
      logger2.info('Message 2');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle undefined namespace in logger', () => {
      plslog.configure({ namespaces: 'app:*', level: 'debug' });
      // This shouldn't happen in practice, but test edge case
      // When undefined is passed, it defaults to DEFAULT_NAMESPACE ('app')
      const logger = plslog({ namespace: undefined as any });
      logger.debug('Message');
      // Default namespace 'app' matches 'app:*'
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('scenario table verification', () => {
    it('scenario 1: no global config, no logger namespace → should log', () => {
      plslog.configure({ namespaces: undefined, level: 'debug' });
      const logger = plslog(); // Uses default namespace
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('scenario 2: no global config, logger namespace app:chat → should log', () => {
      plslog.configure({ namespaces: undefined, level: 'debug' });
      const logger = plslog({ namespace: 'app:chat' });
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('scenario 3: global config app:*, no logger namespace → should log', () => {
      plslog.configure({ namespaces: 'app:*', level: 'debug' });
      const logger = plslog(); // Uses default namespace 'app'
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('scenario 4: global config app:*, logger namespace app:chat → should log', () => {
      plslog.configure({ namespaces: 'app:*', level: 'debug' });
      const logger = plslog({ namespace: 'app:chat' });
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('scenario 5: global config app:chat, no logger namespace → should not log', () => {
      plslog.configure({ namespaces: 'app:chat', level: 'debug' });
      const logger = plslog(); // Uses default namespace 'app'
      logger.debug('Message');
      expect(consoleDebugSpy).not.toHaveBeenCalled();
    });

    it('scenario 6: global config app:chat, logger namespace app:db → should not log', () => {
      plslog.configure({ namespaces: 'app:chat', level: 'debug' });
      const logger = plslog({ namespace: 'app:db' });
      logger.debug('Message');
      expect(consoleDebugSpy).not.toHaveBeenCalled();
    });
  });

  describe('special character escaping in patterns', () => {
    it('should not match namespaces where dot in pattern acts as regex any-char', () => {
      plslog.configure({ namespaces: 'app.core:*', level: 'debug' });
      const match = plslog({ namespace: 'app.core:auth' });
      const noMatch = plslog({ namespace: 'appXcoreYauth' });

      match.debug('should log');
      noMatch.debug('should not log');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should match exact dot-separated namespace with wildcard', () => {
      plslog.configure({ namespaces: 'app.core:*', level: 'debug' });
      const logger1 = plslog({ namespace: 'app.core:auth' });
      const logger2 = plslog({ namespace: 'app.core:db' });

      logger1.debug('Message 1');
      logger2.info('Message 2');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
    });

    it('should not match when plus in pattern is treated as regex quantifier', () => {
      plslog.configure({ namespaces: 'api+v2:*', level: 'debug' });
      const match = plslog({ namespace: 'api+v2:users' });
      const noMatch = plslog({ namespace: 'apiv2:users' }); // would match if + was unescaped

      match.debug('should log');
      noMatch.debug('should not log');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should handle negation patterns with dots', () => {
      plslog.configure({ namespaces: 'app.core:*,-app.core:db:*', level: 'debug' });
      const match = plslog({ namespace: 'app.core:auth' });
      const excluded = plslog({ namespace: 'app.core:db:query' });
      const noMatch = plslog({ namespace: 'appXcoreYauth' }); // dot unescaped would match this

      match.debug('should log');
      excluded.info('should not log - excluded');
      noMatch.warn('should not log - no match');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).not.toHaveBeenCalled();
      expect(consoleWarnSpy).not.toHaveBeenCalled();
    });
  });

  describe('string namespace shorthand with filtering', () => {
    it('should log when string namespace matches wildcard pattern', () => {
      plslog.configure({ namespaces: 'app:*', level: 'debug' });
      const logger = plslog('app:chat');
      logger.debug('Message');
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should not log when string namespace does not match pattern', () => {
      plslog.configure({ namespaces: 'app:*', level: 'debug' });
      const logger = plslog('other:namespace');
      logger.debug('Message');
      expect(consoleDebugSpy).not.toHaveBeenCalled();
    });

    it('should work identically to object syntax with namespace filtering', () => {
      plslog.configure({ namespaces: 'service:*', level: 'debug' });
      const loggerString = plslog('service:api');
      const loggerObject = plslog({ namespace: 'service:api' });

      loggerString.debug('String namespace');
      loggerObject.debug('Object namespace');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(2);
    });

    it('should handle multiple namespaces with string syntax', () => {
      plslog.configure({ namespaces: 'app:*', level: 'debug' });
      const logger1 = plslog('app:chat');
      const logger2 = plslog('app:db');
      const logger3 = plslog('app:api');

      logger1.debug('Message 1');
      logger2.info('Message 2');
      logger3.warn('Message 3');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    });
  });
});
