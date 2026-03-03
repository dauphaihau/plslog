import { describe, it, expect } from 'vitest';
import Styler from '../styler';
import { LOG_COLORS } from '../constants';

describe('Styler', () => {
  describe('style()', () => {
    it('should return logMessage and logStyles', () => {
      const result = Styler.style({
        namespace: 'test',
        level: 'debug',
        location: '',
        formattedMessage: 'Hello',
      });
      expect(result).toHaveProperty('logMessage');
      expect(result).toHaveProperty('logStyles');
    });

    it('should use %c format specifiers in logMessage', () => {
      const result = Styler.style({
        namespace: 'test',
        level: 'debug',
        location: '',
        formattedMessage: 'Hello',
      });
      expect(result.logMessage).toContain('%c');
    });

    it('should include namespace in square brackets', () => {
      const result = Styler.style({
        namespace: 'my:service',
        level: 'info',
        location: '',
        formattedMessage: 'msg',
      });
      expect(result.logMessage).toContain('[my:service]');
    });

    it('should include uppercased level name', () => {
      const levels = ['debug', 'info', 'warn', 'error'] as const;
      for (const level of levels) {
        const result = Styler.style({ namespace: 'test', level, location: '', formattedMessage: 'msg' });
        expect(result.logMessage).toContain(level.toUpperCase());
      }
    });

    it('should include the formatted message', () => {
      const result = Styler.style({
        namespace: 'test',
        level: 'error',
        location: '',
        formattedMessage: 'something went wrong',
      });
      expect(result.logMessage).toContain('something went wrong');
    });

    it('should return exactly 4 styles', () => {
      const result = Styler.style({
        namespace: 'test',
        level: 'debug',
        location: '',
        formattedMessage: 'msg',
      });
      expect(result.logStyles).toHaveLength(4);
    });

    it('should have empty string as 4th style (for formatted message)', () => {
      const result = Styler.style({
        namespace: 'test',
        level: 'debug',
        location: '',
        formattedMessage: 'msg',
      });
      expect(result.logStyles[3]).toBe('');
    });

    it('should apply debug level color', () => {
      const result = Styler.style({ namespace: 'test', level: 'debug', location: '', formattedMessage: 'msg' });
      expect(result.logStyles[1]).toContain(LOG_COLORS.debug);
    });

    it('should apply info level color', () => {
      const result = Styler.style({ namespace: 'test', level: 'info', location: '', formattedMessage: 'msg' });
      expect(result.logStyles[1]).toContain(LOG_COLORS.info);
    });

    it('should apply warn level color', () => {
      const result = Styler.style({ namespace: 'test', level: 'warn', location: '', formattedMessage: 'msg' });
      expect(result.logStyles[1]).toContain(LOG_COLORS.warn);
    });

    it('should apply error level color', () => {
      const result = Styler.style({ namespace: 'test', level: 'error', location: '', formattedMessage: 'msg' });
      expect(result.logStyles[1]).toContain(LOG_COLORS.error);
    });

    it('should include location in logMessage', () => {
      const result = Styler.style({
        namespace: 'test',
        level: 'debug',
        location: 'app.ts:42',
        formattedMessage: 'msg',
      });
      expect(result.logMessage).toContain('app.ts:42');
    });

    it('should produce different logMessages for different levels', () => {
      const debug = Styler.style({ namespace: 'test', level: 'debug', location: '', formattedMessage: 'msg' });
      const error = Styler.style({ namespace: 'test', level: 'error', location: '', formattedMessage: 'msg' });
      expect(debug.logMessage).not.toBe(error.logMessage);
    });

    it('should produce different styles for different levels', () => {
      const debug = Styler.style({ namespace: 'test', level: 'debug', location: '', formattedMessage: 'msg' });
      const error = Styler.style({ namespace: 'test', level: 'error', location: '', formattedMessage: 'msg' });
      expect(debug.logStyles[1]).not.toBe(error.logStyles[1]);
    });
  });
});
