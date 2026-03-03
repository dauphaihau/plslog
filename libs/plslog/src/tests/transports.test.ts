import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import plslog from '../logger';
import type { TransportEntry } from '../types';

describe('Transports', () => {
  let consoleDebugSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    consoleDebugSpy = vi.spyOn(console, 'debug').mockImplementation(() => {});
    vi.spyOn(console, 'info').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    plslog.configure({
      namespaces: '*',
      level: 'debug',
      dedup: { enabled: false },
      transports: [],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  describe('basic invocation', () => {
    it('calls write() on every passing log', () => {
      const write = vi.fn();
      plslog.configure({ transports: [{ write }] });
      const logger = plslog({ namespace: 'test' });

      logger.debug('hello');

      expect(write).toHaveBeenCalledTimes(1);
    });

    it('works for all 4 levels', () => {
      const write = vi.fn();
      plslog.configure({ transports: [{ write }] });
      const logger = plslog({ namespace: 'test' });

      logger.debug('d');
      logger.info('i');
      logger.warn('w');
      logger.error('e');

      expect(write).toHaveBeenCalledTimes(4);
    });

    it('calls all multiple transports', () => {
      const write1 = vi.fn();
      const write2 = vi.fn();
      plslog.configure({ transports: [{ write: write1 }, { write: write2 }] });
      const logger = plslog({ namespace: 'test' });

      logger.info('msg');

      expect(write1).toHaveBeenCalledTimes(1);
      expect(write2).toHaveBeenCalledTimes(1);
    });

    it('makes no calls when transports is empty array', () => {
      const write = vi.fn();
      plslog.configure({ transports: [] });
      const logger = plslog({ namespace: 'test' });

      logger.debug('msg');

      expect(write).not.toHaveBeenCalled();
    });
  });

  describe('TransportEntry shape', () => {
    it('entry contains namespace, level, and message', () => {
      let captured: TransportEntry | undefined;
      plslog.configure({ transports: [{ write: (e) => { captured = e; } }] });
      const logger = plslog({ namespace: 'app:api' });

      logger.warn('something happened');

      expect(captured).toBeDefined();
      expect(captured!.namespace).toBe('app:api');
      expect(captured!.level).toBe('warn');
      expect(captured!.message).toBe('something happened');
    });

    it('args is the raw array, not a formatted string', () => {
      let captured: TransportEntry | undefined;
      plslog.configure({ transports: [{ write: (e) => { captured = e; } }] });
      const logger = plslog({ namespace: 'test' });
      const obj = { id: 1, name: 'Alice' };

      logger.debug('user', obj);

      expect(Array.isArray(captured!.args)).toBe(true);
      expect(captured!.args[0]).toBe(obj); // same reference
    });

    it('timestamp is a number', () => {
      let captured: TransportEntry | undefined;
      plslog.configure({ transports: [{ write: (e) => { captured = e; } }] });
      const before = Date.now();
      plslog({ namespace: 'test' }).info('ts check');
      const after = Date.now();

      expect(typeof captured!.timestamp).toBe('number');
      expect(captured!.timestamp).toBeGreaterThanOrEqual(before);
      expect(captured!.timestamp).toBeLessThanOrEqual(after);
    });
  });

  describe('per-transport level filtering', () => {
    it('transport.levels restricts which levels invoke write()', () => {
      const write = vi.fn();
      plslog.configure({ transports: [{ write, levels: ['error', 'warn'] }] });
      const logger = plslog({ namespace: 'test' });

      logger.debug('d');
      logger.info('i');
      logger.warn('w');
      logger.error('e');

      expect(write).toHaveBeenCalledTimes(2);
      const levels = write.mock.calls.map((c) => (c[0] as TransportEntry).level);
      expect(levels).toContain('warn');
      expect(levels).toContain('error');
    });

    it('omitting levels passes all levels through', () => {
      const write = vi.fn();
      plslog.configure({ transports: [{ write }] }); // no levels field
      const logger = plslog({ namespace: 'test' });

      logger.debug('d');
      logger.info('i');
      logger.warn('w');
      logger.error('e');

      expect(write).toHaveBeenCalledTimes(4);
    });

    it('level not in transport.levels does not invoke write()', () => {
      const write = vi.fn();
      plslog.configure({ transports: [{ write, levels: ['error'] }] });
      const logger = plslog({ namespace: 'test' });

      logger.debug('msg');
      logger.info('msg');
      logger.warn('msg');

      expect(write).not.toHaveBeenCalled();
    });
  });

  describe('error isolation', () => {
    it('throwing write() does not crash the logger', () => {
      plslog.configure({ transports: [{ write: () => { throw new Error('boom'); } }] });
      const logger = plslog({ namespace: 'test' });

      expect(() => logger.debug('msg')).not.toThrow();
    });

    it('console output still fires when transport throws', () => {
      plslog.configure({ transports: [{ write: () => { throw new Error('boom'); } }] });
      const logger = plslog({ namespace: 'test' });

      logger.debug('msg');

      expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    });

    it('subsequent transports still called after one throws', () => {
      const write2 = vi.fn();
      plslog.configure({
        transports: [
          { write: () => { throw new Error('first fails'); } },
          { write: write2 },
        ],
      });
      const logger = plslog({ namespace: 'test' });

      logger.info('msg');

      expect(write2).toHaveBeenCalledTimes(1);
    });
  });

  describe('filtering integration', () => {
    it('transport not called when log is blocked by namespace filter', () => {
      const write = vi.fn();
      plslog.configure({ namespaces: 'allowed', transports: [{ write }] });
      const logger = plslog({ namespace: 'blocked' });

      logger.debug('msg');

      expect(write).not.toHaveBeenCalled();
    });

    it('transport not called when blocked by level config', () => {
      const write = vi.fn();
      plslog.configure({ level: 'error', transports: [{ write }] });
      const logger = plslog({ namespace: 'test' });

      logger.debug('msg');
      logger.info('msg');
      logger.warn('msg');

      expect(write).not.toHaveBeenCalled();
    });

    it('transport not called when blocked by activeLevels', () => {
      const write = vi.fn();
      plslog.configure({ activeLevels: ['warn', 'error'], transports: [{ write }] });
      const logger = plslog({ namespace: 'test' });

      logger.debug('msg');
      logger.info('msg');

      expect(write).not.toHaveBeenCalled();

      // Cleanup activeLevels so it doesn't affect other tests
      plslog.configure({ activeLevels: undefined });
    });

    it('transport not called when blocked by when()', () => {
      const write = vi.fn();
      plslog.configure({ transports: [{ write }] });
      const logger = plslog({ namespace: 'test' });

      logger.when(false).debug('msg');

      expect(write).not.toHaveBeenCalled();
    });

    it('transport not called when blocked by unless()', () => {
      const write = vi.fn();
      plslog.configure({ transports: [{ write }] });
      const logger = plslog({ namespace: 'test' });

      logger.unless(true).debug('msg');

      expect(write).not.toHaveBeenCalled();
    });
  });

  describe('dedup integration', () => {
    it('transport called once per flush, not per occurrence', () => {
      const write = vi.fn();
      plslog.configure({ transports: [{ write }] });
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('looped');
      logger.debug('looped');
      logger.debug('looped');

      expect(write).not.toHaveBeenCalled();

      vi.advanceTimersByTime(100);

      expect(write).toHaveBeenCalledTimes(1);
    });

    it('timestamp in transport entry is firstTimestamp, not flush time', () => {
      let captured: TransportEntry | undefined;
      plslog.configure({ transports: [{ write: (e) => { captured = e; } }] });
      const logger = plslog({ namespace: 'test' }).once(true);

      const before = Date.now();
      logger.debug('looped');
      const after = Date.now();

      // Advance time so flush happens later
      vi.advanceTimersByTime(100);

      expect(captured).toBeDefined();
      expect(captured!.timestamp).toBeGreaterThanOrEqual(before);
      expect(captured!.timestamp).toBeLessThanOrEqual(after);
    });

    it('message includes (xN, ...) suffix when count > 1', () => {
      let captured: TransportEntry | undefined;
      plslog.configure({ transports: [{ write: (e) => { captured = e; } }] });
      const logger = plslog({ namespace: 'test' }).once(true);

      logger.debug('repeated');
      logger.debug('repeated');

      vi.advanceTimersByTime(100);

      expect(captured!.message).toMatch(/\(x2,/);
    });
  });

  describe('configure() behavior', () => {
    it('transports added after logger creation are invoked', () => {
      const logger = plslog({ namespace: 'test' });
      const write = vi.fn();

      // Logger created before transport is configured
      plslog.configure({ transports: [{ write }] });
      logger.debug('msg');

      expect(write).toHaveBeenCalledTimes(1);
    });

    it('successive configure() replaces transports (shallow merge)', () => {
      const write1 = vi.fn();
      const write2 = vi.fn();
      plslog.configure({ transports: [{ write: write1 }] });
      plslog.configure({ transports: [{ write: write2 }] });
      const logger = plslog({ namespace: 'test' });

      logger.debug('msg');

      expect(write1).not.toHaveBeenCalled();
      expect(write2).toHaveBeenCalledTimes(1);
    });

    it('transports: [] clears all transports', () => {
      const write = vi.fn();
      plslog.configure({ transports: [{ write }] });
      plslog.configure({ transports: [] });
      const logger = plslog({ namespace: 'test' });

      logger.debug('msg');

      expect(write).not.toHaveBeenCalled();
    });
  });
});
