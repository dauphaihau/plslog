import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import plslog from '../logger';

describe('Field Filtering', () => {
  // Mock console methods
  const consoleSpy = {
    debug: vi.spyOn(console, 'debug').mockImplementation(() => {}),
    info: vi.spyOn(console, 'info').mockImplementation(() => {}),
    warn: vi.spyOn(console, 'warn').mockImplementation(() => {}),
    error: vi.spyOn(console, 'error').mockImplementation(() => {}),
  };

  beforeEach(() => {
    // Reset configuration before each test
    plslog.configure({
      namespaces: '*',
      level: 'debug',
      filterFields: undefined,
      filterMode: undefined,
      filterReplacement: undefined,
    });

    // Clear all mocks
    consoleSpy.debug.mockClear();
    consoleSpy.info.mockClear();
    consoleSpy.warn.mockClear();
    consoleSpy.error.mockClear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Global filterFields', () => {
    it('should redact fields globally when configured', () => {
      plslog.configure({
        filterFields: ['password', 'token'],
        filterMode: 'redact',
      });

      const logger = plslog('test');
      logger.info('User data', {
        username: 'john',
        password: 'secret123',
        token: 'abc-def',
      });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('username');
      expect(loggedMessage).toContain('john');
      expect(loggedMessage).toContain('password');
      expect(loggedMessage).toContain('***REDACTED***');
      expect(loggedMessage).toContain('token');
      expect(loggedMessage).not.toContain('secret123');
      expect(loggedMessage).not.toContain('abc-def');
    });

    it('should hide fields when filterMode is "hide"', () => {
      plslog.configure({
        filterFields: ['metadata', '_internal'],
        filterMode: 'hide',
      });

      const logger = plslog('test');
      logger.info('Data', {
        id: 123,
        metadata: { foo: 'bar' },
        _internal: 'hidden',
      });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('id');
      expect(loggedMessage).toContain('123');
      expect(loggedMessage).not.toContain('metadata');
      expect(loggedMessage).not.toContain('_internal');
      expect(loggedMessage).not.toContain('hidden');
    });

    it('should show type when filterMode is "type"', () => {
      plslog.configure({
        filterFields: ['data'],
        filterMode: 'type',
      });

      const logger = plslog('test');
      logger.info('Test', {
        name: 'John',
        data: { complex: 'object' },
      });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('[object]');
      expect(loggedMessage).not.toContain('complex');
    });

    it('should show length when filterMode is "length"', () => {
      plslog.configure({
        filterFields: ['longString'],
        filterMode: 'length',
      });

      const logger = plslog('test');
      logger.info('Test', {
        longString: 'abcdefghij',
        items: [1, 2, 3],
      });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('[10 chars]');
      expect(loggedMessage).not.toContain('abcdefghij');
    });

    it('should support regex patterns for field filtering', () => {
      plslog.configure({
        filterFields: [/.*secret.*/i, /.*token$/i], // Match fields ending with 'token' (case insensitive)
        filterMode: 'redact',
      });

      const logger = plslog('test');
      logger.info('Test', {
        apiSecret: 'hidden1',
        my_secret_key: 'hidden2',
        accessToken: 'hidden3',
        email: 'visible@example.com',
      });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('***REDACTED***');
      expect(loggedMessage).toContain('visible@example.com');
      expect(loggedMessage).not.toContain('hidden1');
      expect(loggedMessage).not.toContain('hidden2');
      expect(loggedMessage).not.toContain('hidden3');
    });

    it('should support function predicates for field filtering', () => {
      plslog.configure({
        filterFields: [
          (key, value) => !key.startsWith('_'), // Return false to filter (hide fields starting with _)
          (key, value) => !(typeof value === 'string' && value.length > 50), // Return false to filter long strings
        ],
        filterMode: 'hide',
      });

      const logger = plslog('test');
      logger.info('Test', {
        _private: 'hidden',
        public: 'visible',
        longText: 'a'.repeat(100),
        shortText: 'visible',
      });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('public');
      expect(loggedMessage).toContain('visible');
      expect(loggedMessage).not.toContain('_private');
      expect(loggedMessage).not.toContain('hidden');
      expect(loggedMessage).not.toContain('longText');
    });

    it('should use custom replacement text', () => {
      plslog.configure({
        filterFields: ['password'],
        filterMode: 'redact',
        filterReplacement: '🔒 HIDDEN',
      });

      const logger = plslog('test');
      logger.info('Login', { password: 'secret' });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('🔒 HIDDEN');
      expect(loggedMessage).not.toContain('secret');
    });
  });

  describe('Per-log pick()', () => {
    it('should only log picked fields', () => {
      const logger = plslog('test');
      logger
        .pick(['name', 'email'])
        .info('User', {
          id: 123,
          name: 'John',
          email: 'john@example.com',
          password: 'secret',
          metadata: { foo: 'bar' },
        });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('name');
      expect(loggedMessage).toContain('John');
      expect(loggedMessage).toContain('email');
      expect(loggedMessage).toContain('john@example.com');
      expect(loggedMessage).not.toContain('id');
      expect(loggedMessage).not.toContain('123');
      expect(loggedMessage).not.toContain('password');
      expect(loggedMessage).not.toContain('metadata');
    });

    it('should support dot notation for nested fields', () => {
      const logger = plslog('test');
      logger
        .pick(['user.name', 'user.email'])
        .info('Data', {
          user: {
            id: 123,
            name: 'John',
            email: 'john@example.com',
            password: 'secret',
          },
          order: {
            id: 456,
            total: 100,
          },
        });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('name');
      expect(loggedMessage).toContain('John');
      expect(loggedMessage).toContain('email');
      expect(loggedMessage).not.toContain('password');
      expect(loggedMessage).not.toContain('order');
    });

    it('should support wildcard for nested fields', () => {
      const logger = plslog('test');
      logger
        .pick(['user.*'])
        .info('Data', {
          user: {
            id: 123,
            name: 'John',
            email: 'john@example.com',
          },
          order: {
            id: 456,
            total: 100,
          },
        });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('user');
      expect(loggedMessage).toContain('123');
      expect(loggedMessage).toContain('John');
      expect(loggedMessage).not.toContain('order');
    });

    it('should reset pick after each log', () => {
      const logger = plslog('test');

      // First log with pick
      logger.pick(['name']).info('First', { name: 'John', age: 30 });

      // Second log without pick should show all fields
      logger.info('Second', { name: 'Jane', age: 25 });

      const firstLog = consoleSpy.info.mock.calls[0][0];
      const secondLog = consoleSpy.info.mock.calls[1][0];

      expect(firstLog).toContain('name');
      expect(firstLog).not.toContain('age');

      expect(secondLog).toContain('name');
      expect(secondLog).toContain('age');
      expect(secondLog).toContain('25');
    });
  });

  describe('Per-log omit()', () => {
    it('should omit specified fields', () => {
      const logger = plslog('test');
      logger
        .omit(['password', 'token'])
        .info('Login', {
          username: 'john',
          password: 'secret',
          token: 'abc',
          email: 'john@example.com',
        });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('username');
      expect(loggedMessage).toContain('email');
      expect(loggedMessage).toContain('***REDACTED***');
      expect(loggedMessage).not.toContain('secret');
      expect(loggedMessage).not.toContain('abc');
    });

    it('should support regex patterns', () => {
      const logger = plslog('test');
      logger
        .omit([/^_/, /metadata$/i])
        .filterMode('hide') // Use hide mode to completely remove fields
        .info('Data', {
          name: 'John',
          _internal: 'hidden',
          _private: 'hidden',
          userMetadata: 'hidden',
          email: 'visible',
        });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('name');
      expect(loggedMessage).toContain('email');
      expect(loggedMessage).not.toContain('_internal');
      expect(loggedMessage).not.toContain('_private');
      expect(loggedMessage).not.toContain('userMetadata');
    });

    it('should reset omit after each log', () => {
      const logger = plslog('test');

      // First log with omit
      logger.omit(['age']).info('First', { name: 'John', age: 30 });

      // Second log without omit should show all fields
      logger.info('Second', { name: 'Jane', age: 25 });

      const firstLog = consoleSpy.info.mock.calls[0][0];
      const secondLog = consoleSpy.info.mock.calls[1][0];

      expect(firstLog).toContain('name');
      expect(firstLog).not.toContain('30');

      expect(secondLog).toContain('name');
      expect(secondLog).toContain('25');
    });
  });

  describe('Per-log filterMode()', () => {
    it('should override global filter mode', () => {
      plslog.configure({
        filterMode: 'redact',
      });

      const logger = plslog('test');
      logger
        .omit(['password'])
        .filterMode('type')
        .info('Login', {
          username: 'john',
          password: 'secret123',
        });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('[string]');
      expect(loggedMessage).not.toContain('***REDACTED***');
      expect(loggedMessage).not.toContain('secret123');
    });

    it('should support custom replacement text', () => {
      const logger = plslog('test');
      logger
        .omit(['apiKey'])
        .filterMode('redact', '🔒 SECRET')
        .info('Config', {
          apiKey: 'xyz-123',
          endpoint: '/api/v1',
        });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('🔒 SECRET');
      expect(loggedMessage).not.toContain('xyz-123');
    });
  });

  describe('Combination: Global + Per-log filtering', () => {
    it('should apply both global and per-log filters', () => {
      // Global filter for security
      plslog.configure({
        filterFields: ['password', 'token'],
        filterMode: 'redact',
      });

      const logger = plslog('test');

      // Per-log filter for context
      logger
        .omit(['metadata', '__v'])
        .filterMode('hide') // Use hide mode for per-log omit
        .info('User', {
          id: 123,
          name: 'John',
          password: 'secret',  // Global filter
          token: 'abc',        // Global filter
          metadata: { foo: 'bar' },  // Per-log filter
          __v: 1,              // Per-log filter
        });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('id');
      expect(loggedMessage).toContain('name');
      expect(loggedMessage).toContain('***REDACTED***'); // password & token
      expect(loggedMessage).not.toContain('secret');
      expect(loggedMessage).not.toContain('abc');
      expect(loggedMessage).not.toContain('metadata');
      expect(loggedMessage).not.toContain('__v');
    });

    it('should allow pick to show fields while global filter still applies', () => {
      plslog.configure({
        filterFields: ['password'],
        filterMode: 'redact',
      });

      const logger = plslog('test');
      logger
        .pick(['name', 'password'])
        .info('User', {
          name: 'John',
          email: 'john@example.com',
          password: 'secret',
          age: 30,
        });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('name');
      expect(loggedMessage).toContain('password');
      expect(loggedMessage).toContain('***REDACTED***'); // password still redacted by global filter
      expect(loggedMessage).not.toContain('email'); // filtered by pick
      expect(loggedMessage).not.toContain('age'); // filtered by pick
      expect(loggedMessage).not.toContain('secret');
    });
  });

  describe('Chainable methods', () => {
    it('should chain pick with maxDepth', () => {
      const logger = plslog('test');
      logger
        .maxDepth(2)
        .pick(['user'])
        .info('Data', {
          user: { name: 'John' },
          order: { id: 123 },
        });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('user');
      expect(loggedMessage).not.toContain('order');
    });

    it('should chain omit with filterMode', () => {
      const logger = plslog('test');
      logger
        .omit(['secret'])
        .filterMode('hide')
        .info('Data', {
          name: 'John',
          secret: 'hidden',
        });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('name');
      expect(loggedMessage).not.toContain('secret');
    });

    it('should return logger instance for chaining', () => {
      const logger = plslog('test');
      const result = logger
        .pick(['name'])
        .omit(['age'])
        .filterMode('redact')
        .info('Test', { name: 'John', age: 30 });

      expect(result).toBe(logger);
    });
  });

  describe('Nested objects', () => {
    it('should filter fields in deeply nested objects', () => {
      plslog.configure({
        filterFields: ['password', 'token'],
        filterMode: 'redact',
      });

      const logger = plslog('test');
      logger.info('Deep', {
        user: {
          profile: {
            settings: {
              password: 'secret',
              theme: 'dark',
            },
            auth: {
              token: 'abc-123',
            },
          },
        },
      });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('theme');
      expect(loggedMessage).toContain('dark');
      expect(loggedMessage).toContain('***REDACTED***');
      expect(loggedMessage).not.toContain('secret');
      expect(loggedMessage).not.toContain('abc-123');
    });

    it('should pick nested fields correctly', () => {
      const logger = plslog('test');
      logger
        .pick(['user.profile.name', 'order.id'])
        .info('Data', {
          user: {
            id: 1,
            profile: {
              name: 'John',
              email: 'john@example.com',
            },
          },
          order: {
            id: 100,
            total: 50,
          },
        });

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('name');
      expect(loggedMessage).toContain('John');
      expect(loggedMessage).toContain('id');
      expect(loggedMessage).toContain('100');
      expect(loggedMessage).not.toContain('email');
      expect(loggedMessage).not.toContain('total');
    });
  });

  describe('Arrays', () => {
    it('should filter fields in array elements', () => {
      plslog.configure({
        filterFields: ['password'],
        filterMode: 'redact',
      });

      const logger = plslog('test');
      logger.info('Users', [
        { id: 1, name: 'John', password: 'secret1' },
        { id: 2, name: 'Jane', password: 'secret2' },
      ]);

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('John');
      expect(loggedMessage).toContain('Jane');
      expect(loggedMessage).toContain('***REDACTED***');
      expect(loggedMessage).not.toContain('secret1');
      expect(loggedMessage).not.toContain('secret2');
    });

    it('should apply pick to array elements', () => {
      const logger = plslog('test');
      logger
        .pick(['name'])
        .info('Users', [
          { id: 1, name: 'John', email: 'john@example.com' },
          { id: 2, name: 'Jane', email: 'jane@example.com' },
        ]);

      const loggedMessage = consoleSpy.info.mock.calls[0][0];
      expect(loggedMessage).toContain('name');
      expect(loggedMessage).toContain('John');
      expect(loggedMessage).toContain('Jane');
      expect(loggedMessage).not.toContain('id');
      expect(loggedMessage).not.toContain('email');
    });
  });
});

