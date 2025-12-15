import {
  describe, it, expect, vi, beforeEach, afterEach
} from 'vitest';
import plslog from '../logger';

describe('activeLevels (environment-based show/hide)', () => {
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
  });

  afterEach(() => {
    vi.restoreAllMocks();
    // Reset global config
    plslog.configure({ namespaces: undefined, level: undefined, activeLevels: undefined });
  });

  it('should only log levels specified in activeLevels', () => {
    plslog.configure({ namespaces: '*', activeLevels: ['warn', 'error'] });
    const logger = plslog({ namespace: 'test' });

    logger.debug('Debug message');
    logger.info('Info message');
    logger.warn('Warn message');
    logger.error('Error message');

    expect(consoleDebugSpy).not.toHaveBeenCalled();
    expect(consoleInfoSpy).not.toHaveBeenCalled();
    expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
  });

  it('should log all levels when activeLevels includes all levels (development mode)', () => {
    plslog.configure({ namespaces: '*', activeLevels: ['debug', 'info', 'warn', 'error'] });
    const logger = plslog({ namespace: 'test' });

    logger.debug('Debug message');
    logger.info('Info message');
    logger.warn('Warn message');
    logger.error('Error message');

    expect(consoleDebugSpy).toHaveBeenCalledTimes(1);
    expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
    expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
  });

  it('should only log warn and error in production-like scenario', () => {
    plslog.configure({ namespaces: '*', activeLevels: ['warn', 'error'] });
    const logger = plslog({ namespace: 'test' });

    logger.debug('Debug message');
    logger.info('Info message');
    logger.warn('Warn message');
    logger.error('Error message');

    expect(consoleDebugSpy).not.toHaveBeenCalled();
    expect(consoleInfoSpy).not.toHaveBeenCalled();
    expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
  });

  it('should hide all logs when activeLevels is empty array', () => {
    plslog.configure({ namespaces: '*', activeLevels: [] });
    const logger = plslog({ namespace: 'test' });

    logger.debug('Debug message');
    logger.info('Info message');
    logger.warn('Warn message');
    logger.error('Error message');

    expect(consoleDebugSpy).not.toHaveBeenCalled();
    expect(consoleInfoSpy).not.toHaveBeenCalled();
    expect(consoleWarnSpy).not.toHaveBeenCalled();
    expect(consoleErrorSpy).not.toHaveBeenCalled();
  });

  it('should take precedence over level configuration when activeLevels is set', () => {
    plslog.configure({ namespaces: '*', level: 'debug', activeLevels: ['error'] });
    const logger = plslog({ namespace: 'test' });

    logger.debug('Debug message');
    logger.info('Info message');
    logger.warn('Warn message');
    logger.error('Error message');

    // Even though level is 'debug', activeLevels should take precedence
    expect(consoleDebugSpy).not.toHaveBeenCalled();
    expect(consoleInfoSpy).not.toHaveBeenCalled();
    expect(consoleWarnSpy).not.toHaveBeenCalled();
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
  });

  it('should fall back to level-based filtering when activeLevels is not set', () => {
    plslog.configure({ namespaces: '*', level: 'warn' });
    const logger = plslog({ namespace: 'test' });

    logger.debug('Debug message');
    logger.info('Info message');
    logger.warn('Warn message');
    logger.error('Error message');

    // Should use level-based filtering since activeLevels is not set
    expect(consoleDebugSpy).not.toHaveBeenCalled();
    expect(consoleInfoSpy).not.toHaveBeenCalled();
    expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
  });

  it('should handle single level in activeLevels', () => {
    plslog.configure({ namespaces: '*', activeLevels: ['error'] });
    const logger = plslog({ namespace: 'test' });

    logger.debug('Debug message');
    logger.info('Info message');
    logger.warn('Warn message');
    logger.error('Error message');

    expect(consoleDebugSpy).not.toHaveBeenCalled();
    expect(consoleInfoSpy).not.toHaveBeenCalled();
    expect(consoleWarnSpy).not.toHaveBeenCalled();
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
  });

  it('should work with instance-level configuration when activeLevels is set globally', () => {
    plslog.configure({ namespaces: '*', activeLevels: ['warn', 'error'] });
    const logger = plslog({ namespace: 'test', level: 'debug' });

    logger.debug('Debug message');
    logger.info('Info message');
    logger.warn('Warn message');
    logger.error('Error message');

    // activeLevels should take precedence over instance level
    expect(consoleDebugSpy).not.toHaveBeenCalled();
    expect(consoleInfoSpy).not.toHaveBeenCalled();
    expect(consoleWarnSpy).toHaveBeenCalledTimes(1);
    expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
  });
});
