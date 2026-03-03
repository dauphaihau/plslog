import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import plslog from '../logger';

describe('Deduplication', () => {
  let consoleDebugSpy: ReturnType<typeof vi.spyOn>;
  let consoleInfoSpy: ReturnType<typeof vi.spyOn>;
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers(); // Mock timers for setTimeout testing
    consoleDebugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});
    consoleInfoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    plslog.configure({
      namespaces: '*',
      level: 'debug',
      dedup: { enabled: false } // Reset dedup to default
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('basic deduplication', () => {
    it('should deduplicate identical consecutive logs', () => {
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('Message');
      logger.debug('Message');
      logger.debug('Message');

      // Should buffer, not log yet
      expect(consoleDebugSpy).not.toHaveBeenCalled();

      // Fast-forward time to trigger flush
      vi.advanceTimersByTime(100);

      // Should log once with count
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleDebugSpy.mock.calls[0][0]).toContain('(x3');
    });

    it('should not deduplicate different messages', () => {
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('Message 1');
      logger.debug('Message 2');

      vi.advanceTimersByTime(100);

      expect(consoleDebugSpy).toHaveBeenCalledTimes(2);
    });

    it('should respect dedup disabled state', () => {
      const logger = plslog({ namespace: 'test' }).once(false);

      logger.debug('Message');
      logger.debug('Message');
      logger.debug('Message');

      // Should log immediately, no buffering
      expect(consoleDebugSpy).toHaveBeenCalledTimes(3);
    });

    it('should show single occurrence without count suffix', () => {
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('Message');

      vi.advanceTimersByTime(100);

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      // Should not contain (x1) for single occurrence
      expect(consoleDebugSpy.mock.calls[0][0]).not.toContain('(x1');
    });
  });

  describe('global configuration', () => {
    it('should enable dedup globally', () => {
      plslog.configure({ dedup: { enabled: true } });
      const logger = plslog({ namespace: 'test' });

      logger.debug('Message');
      logger.debug('Message');

      expect(consoleDebugSpy).not.toHaveBeenCalled();
      vi.advanceTimersByTime(100);
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should allow instance override of global dedup', () => {
      plslog.configure({ dedup: { enabled: true } });
      const logger = plslog({ namespace: 'test', dedup: { enabled: false } });

      logger.debug('Message');
      logger.debug('Message');

      // Should log immediately (instance override)
      expect(consoleDebugSpy).toHaveBeenCalledTimes(2);
    });

    it('should use default config when none specified', () => {
      plslog.configure({});
      const logger = plslog({ namespace: 'test' });

      logger.debug('Message');
      logger.debug('Message');

      // Default is disabled, should log immediately
      expect(consoleDebugSpy).toHaveBeenCalledTimes(2);
    });
  });

  describe('method chaining', () => {
    it('should support dedup method chaining', () => {
      const logger = plslog({ namespace: 'test' });
      const result = logger.once(true);
      expect(result).toBe(logger);
    });

    it('should allow toggling dedup on/off', () => {
      const logger = plslog({ namespace: 'test' });

      logger.once(true).debug('Message 1');
      logger.debug('Message 1');

      vi.advanceTimersByTime(100);
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);

      logger.once(false).debug('Message 2');
      logger.debug('Message 2');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(3); // 1 deduped + 2 immediate
    });

    it('should chain with other logger methods', () => {
      const logger = plslog({ namespace: 'test' });
      const result = logger.once(true).maxDepth(5);
      expect(result).toBe(logger);
    });
  });

  describe('flush behavior', () => {
    it('should reset timeout on new identical log', () => {
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('Message');
      vi.advanceTimersByTime(50); // Half the flush interval

      logger.debug('Message'); // Should reset timeout
      vi.advanceTimersByTime(50); // Total 100ms from first, but only 50 from second

      expect(consoleDebugSpy).not.toHaveBeenCalled(); // Not flushed yet

      vi.advanceTimersByTime(50); // Now 100ms from second log
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleDebugSpy.mock.calls[0][0]).toContain('(x2');
    });

    it('should manually flush with flushDedup()', () => {
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('Message');
      logger.debug('Message');

      expect(consoleDebugSpy).not.toHaveBeenCalled();

      logger.flushDedup(); // Manual flush

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleDebugSpy.mock.calls[0][0]).toContain('(x2');
    });

    it('should support method chaining with flushDedup', () => {
      const logger = plslog({ namespace: 'test' });
      const result = logger.flushDedup();
      expect(result).toBe(logger);
    });

    it('should handle flushDedup when buffer is empty', () => {
      const logger = plslog({ namespace: 'test' });

      // Should not throw or cause issues
      expect(() => logger.flushDedup()).not.toThrow();
      expect(consoleDebugSpy).not.toHaveBeenCalled();
    });
  });

  describe('different log levels', () => {
    it('should deduplicate per level', () => {
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('Message');
      logger.info('Message');
      logger.debug('Message');

      vi.advanceTimersByTime(100);

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
      expect(consoleDebugSpy.mock.calls[0][0]).toContain('(x2');
    });

    it('should deduplicate across all log levels', () => {
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.warn('Warning');
      logger.warn('Warning');
      logger.error('Error');
      logger.error('Error');
      logger.error('Error');

      vi.advanceTimersByTime(100);

      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(consoleWarnSpy.mock.calls[0][0]).toContain('(x2');
      expect(consoleErrorSpy.mock.calls[0][0]).toContain('(x3');
    });
  });

  describe('with arguments', () => {
    it('should deduplicate logs with identical arguments', () => {
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('Message', { key: 'value' });
      logger.debug('Message', { key: 'value' });

      vi.advanceTimersByTime(100);

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleDebugSpy.mock.calls[0][0]).toContain('(x2');
    });

    it('should not deduplicate logs with different arguments', () => {
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('Message', { key: 'value1' });
      logger.debug('Message', { key: 'value2' });

      vi.advanceTimersByTime(100);

      expect(consoleDebugSpy).toHaveBeenCalledTimes(2);
    });

    it('should handle logs without arguments', () => {
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('Message');
      logger.debug('Message');

      vi.advanceTimersByTime(100);

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleDebugSpy.mock.calls[0][0]).toContain('(x2');
    });

    it('should handle logs with multiple arguments', () => {
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('Message', 'arg1', 'arg2', { key: 'value' });
      logger.debug('Message', 'arg1', 'arg2', { key: 'value' });

      vi.advanceTimersByTime(100);

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleDebugSpy.mock.calls[0][0]).toContain('(x2');
    });
  });

  describe('custom flush interval', () => {
    it('should respect custom flush interval', () => {
      plslog.configure({ dedup: { enabled: true, flushInterval: 200 } });
      const logger = plslog({ namespace: 'test' });

      logger.debug('Message');

      vi.advanceTimersByTime(100);
      expect(consoleDebugSpy).not.toHaveBeenCalled();

      vi.advanceTimersByTime(100); // Total 200ms
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('should allow instance-level flush interval override', () => {
      plslog.configure({ dedup: { enabled: true, flushInterval: 200 } });
      const logger = plslog({ namespace: 'test', dedup: { flushInterval: 50 } });

      logger.debug('Message');

      vi.advanceTimersByTime(50);
      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('timestamp formatting', () => {
    it('should include timestamps for deduplicated logs', () => {
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('Message');
      logger.debug('Message');

      vi.advanceTimersByTime(100);

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      const loggedMessage = consoleDebugSpy.mock.calls[0][0];
      // Should contain timestamp pattern (HH:MM:SS.mmm → HH:MM:SS.mmm)
      expect(loggedMessage).toMatch(/\d{2}:\d{2}:\d{2}\.\d{3}\s→\s\d{2}:\d{2}:\d{2}\.\d{3}/);
    });

    it('should not include timestamps for single occurrences', () => {
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('Message');

      vi.advanceTimersByTime(100);

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      const loggedMessage = consoleDebugSpy.mock.calls[0][0];
      // Should not contain timestamp arrow
      expect(loggedMessage).not.toContain('→');
    });
  });

  describe('integration with namespace filtering', () => {
    it('should not buffer logs filtered by namespace', () => {
      plslog.configure({ namespaces: 'allowed' });
      const logger = plslog({ namespace: 'blocked' }).once(true);

      logger.debug('Message');
      logger.debug('Message');

      vi.advanceTimersByTime(100);

      // Should not log at all (filtered by namespace)
      expect(consoleDebugSpy).not.toHaveBeenCalled();
    });

    it('should deduplicate logs that pass namespace filter', () => {
      plslog.configure({ namespaces: 'test' });
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('Message');
      logger.debug('Message');

      vi.advanceTimersByTime(100);

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      expect(consoleDebugSpy.mock.calls[0][0]).toContain('(x2');
    });
  });

  describe('integration with log levels', () => {
    it('should not buffer logs filtered by level', () => {
      plslog.configure({ level: 'warn' });
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('Message');
      logger.debug('Message');

      vi.advanceTimersByTime(100);

      // Should not log at all (filtered by level)
      expect(consoleDebugSpy).not.toHaveBeenCalled();
    });

    it('should deduplicate logs that pass level filter', () => {
      plslog.configure({ level: 'debug' });
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.warn('Warning');
      logger.warn('Warning');

      vi.advanceTimersByTime(100);

      expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
      expect(consoleWarnSpy.mock.calls[0][0]).toContain('(x2');
    });
  });

  describe('multiple logger instances', () => {
    it('should maintain separate dedup buffers per instance', () => {
      const logger1 = plslog({ namespace: 'test1' }).once(true);
      const logger2 = plslog({ namespace: 'test2' }).once(true);

      logger1.debug('Message');
      logger1.debug('Message');
      logger2.debug('Message');

      vi.advanceTimersByTime(100);

      // Each logger should log once (separate buffers)
      expect(consoleDebugSpy).toHaveBeenCalledTimes(2);
    });

    it('should allow different dedup configs per instance', () => {
      const logger1 = plslog({ namespace: 'test1' }).once(true);
      const logger2 = plslog({ namespace: 'test2' }).once(false);

      logger1.debug('Message');
      logger1.debug('Message');
      logger2.debug('Message');
      logger2.debug('Message');

      // Logger2 logs immediately
      expect(consoleDebugSpy).toHaveBeenCalledTimes(2);

      vi.advanceTimersByTime(100);

      // Logger1 logs after flush
      expect(consoleDebugSpy).toHaveBeenCalledTimes(3);
    });
  });

  describe('integration with field filtering', () => {
    it('should apply pick() filter on dedup flush', () => {
      const logger = plslog({ namespace: 'test' }).once(true);
      const data = { name: 'John', secret: 'hidden' };

      logger.pick(['name']).debug('Data', data);
      logger.pick(['name']).debug('Data', data);

      vi.advanceTimersByTime(100);

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      const loggedMessage = consoleDebugSpy.mock.calls[0][0];
      expect(loggedMessage).toContain('name');
      expect(loggedMessage).not.toContain('secret');
    });

    it('should apply omit() filter on dedup flush', () => {
      const logger = plslog({ namespace: 'test' }).once(true);
      const data = { user: 'john', password: 'secret' };

      logger.omit(['password']).debug('Login', data);
      logger.omit(['password']).debug('Login', data);

      vi.advanceTimersByTime(100);

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      const loggedMessage = consoleDebugSpy.mock.calls[0][0];
      expect(loggedMessage).toContain('user');
      expect(loggedMessage).not.toContain('secret');
    });

    it('should use the latest filterOptions when duplicate logs have different filters', () => {
      const logger = plslog({ namespace: 'test' }).once(true);
      const data = { name: 'John', age: 30, role: 'admin' };

      // First log picks name only
      logger.pick(['name']).debug('Data', data);
      // Second log (duplicate message+args) picks age - latest wins
      logger.pick(['age']).debug('Data', data);

      vi.advanceTimersByTime(100);

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
      const loggedMessage = consoleDebugSpy.mock.calls[0][0];
      expect(loggedMessage).toContain('age');
    });
  });
});
