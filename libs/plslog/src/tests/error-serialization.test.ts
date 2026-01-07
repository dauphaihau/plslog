import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import plslog from '../logger';

describe('Error Serialization', () => {
  let consoleSpy: {
    debug: ReturnType<typeof vi.spyOn>;
    info: ReturnType<typeof vi.spyOn>;
    warn: ReturnType<typeof vi.spyOn>;
    error: ReturnType<typeof vi.spyOn>;
  };

  beforeEach(() => {
    // Mock all console methods
    consoleSpy = {
      debug: vi.spyOn(console, 'debug').mockImplementation(() => {}),
      info: vi.spyOn(console, 'info').mockImplementation(() => {}),
      warn: vi.spyOn(console, 'warn').mockImplementation(() => {}),
      error: vi.spyOn(console, 'error').mockImplementation(() => {}),
    };

    // Reset config before each test
    plslog.configure({
      namespaces: '*',
      level: 'debug',
    });
  });

  afterEach(() => {
    // Clear all mocks
    consoleSpy.debug.mockClear();
    consoleSpy.info.mockClear();
    consoleSpy.warn.mockClear();
    consoleSpy.error.mockClear();
  });

  describe('Basic Error Serialization', () => {
    it('should serialize basic Error with name and message', () => {
      const logger = plslog('test');
      const error = new Error('Test error message');

      logger.error('Error occurred', error);

      expect(consoleSpy.error).toHaveBeenCalledTimes(1);
      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Test error message');
      expect(loggedMessage).toContain('Error');
    });

    it('should include stack trace by default', () => {
      const logger = plslog('test');
      const error = new Error('Error with stack');

      logger.error('Stack test', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('"stack"');
      expect(loggedMessage).toContain('Error: Error with stack');
    });

    it('should serialize different error types', () => {
      const logger = plslog('test');

      const typeError = new TypeError('Type error');
      const rangeError = new RangeError('Range error');
      const syntaxError = new SyntaxError('Syntax error');

      logger.error('TypeError', typeError);
      logger.error('RangeError', rangeError);
      logger.error('SyntaxError', syntaxError);

      expect(consoleSpy.error).toHaveBeenCalledTimes(3);
      expect(consoleSpy.error.mock.calls[0][0]).toContain('TypeError');
      expect(consoleSpy.error.mock.calls[1][0]).toContain('RangeError');
      expect(consoleSpy.error.mock.calls[2][0]).toContain('SyntaxError');
    });
  });

  describe('Error Cause Chain', () => {
    it('should serialize error with single cause', () => {
      const logger = plslog('test');
      const rootCause = new Error('Root cause');
      const error = new Error('Main error', { cause: rootCause });

      logger.error('Error with cause', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Main error');
      expect(loggedMessage).toContain('"cause"');
      expect(loggedMessage).toContain('Root cause');
    });

    it('should serialize deep error cause chain', () => {
      const logger = plslog('test');
      const level3 = new Error('Level 3 error');
      const level2 = new Error('Level 2 error', { cause: level3 });
      const level1 = new Error('Level 1 error', { cause: level2 });

      logger.error('Deep cause chain', level1);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Level 1 error');
      expect(loggedMessage).toContain('Level 2 error');
      expect(loggedMessage).toContain('Level 3 error');
    });

    it('should handle non-Error cause values', () => {
      const logger = plslog('test');
      const error = new Error('Error with string cause', { cause: 'Simple string cause' });

      logger.error('Non-Error cause', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Error with string cause');
      expect(loggedMessage).toContain('Simple string cause');
    });

    it('should respect maxCauseDepth configuration', () => {
      plslog.configure({
        errorSerialization: {
          maxCauseDepth: 2,
        },
      });

      const logger = plslog('test');

      // Create a deep cause chain (5 levels)
      let error: Error = new Error('Level 5');
      for (let i = 4; i >= 1; i--) {
        error = new Error(`Level ${i}`, { cause: error });
      }

      logger.error('Deep chain', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Level 1');
      expect(loggedMessage).toContain('Level 2');
      // Should be truncated at level 2
      expect(loggedMessage).toContain('[Max Cause Depth Reached]');
    });
  });

  describe('Custom Error Properties', () => {
    it('should include custom properties on error', () => {
      const logger = plslog('test');
      const error = new Error('API Error') as any;
      error.statusCode = 500;
      error.endpoint = '/api/users';
      error.method = 'GET';

      logger.error('API failed', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('"statusCode": 500');
      expect(loggedMessage).toContain('"endpoint"');
      expect(loggedMessage).toContain('/api/users');
      expect(loggedMessage).toContain('"method"');
      expect(loggedMessage).toContain('GET');
    });

    it('should not duplicate standard error properties', () => {
      const logger = plslog('test');
      const error = new Error('Test') as any;
      error.customProp = 'custom value';

      logger.error('Custom prop', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      // Should have name, message, stack, and customProp
      // But name, message, stack should only appear once (not duplicated)
      const nameMatches = (loggedMessage.match(/"name"/g) || []).length;
      const messageMatches = (loggedMessage.match(/"message"/g) || []).length;

      expect(nameMatches).toBe(1);
      expect(messageMatches).toBe(1);
      expect(loggedMessage).toContain('customProp');
    });
  });

  describe('Error Serialization Configuration', () => {
    it('should respect includeStack = false', () => {
      plslog.configure({
        errorSerialization: {
          includeStack: false,
        },
      });

      const logger = plslog('test');
      const error = new Error('No stack');

      logger.error('Error without stack', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('No stack');
      expect(loggedMessage).not.toContain('"stack"');
    });

    it('should truncate stack trace with stackFrameLimit', () => {
      plslog.configure({
        errorSerialization: {
          stackFrameLimit: 3,
        },
      });

      const logger = plslog('test');
      const error = new Error('Truncated stack');

      logger.error('Truncated', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Truncated stack');
      expect(loggedMessage).toContain('(truncated)');
    });

    it('should respect includeCause = false', () => {
      plslog.configure({
        errorSerialization: {
          includeCause: false,
        },
      });

      const logger = plslog('test');
      const rootCause = new Error('Root cause');
      const error = new Error('Main error', { cause: rootCause });

      logger.error('No cause', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Main error');
      expect(loggedMessage).not.toContain('Root cause');
      expect(loggedMessage).not.toContain('"cause"');
    });
  });

  describe('AggregateError', () => {
    it('should serialize AggregateError with multiple errors', () => {
      const logger = plslog('test');

      const error1 = new Error('Error 1');
      const error2 = new Error('Error 2');
      const error3 = new Error('Error 3');

      const aggregateError = new AggregateError(
        [error1, error2, error3],
        'Multiple errors occurred'
      );

      logger.error('Aggregate error', aggregateError);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Multiple errors occurred');
      expect(loggedMessage).toContain('"errors"');
      expect(loggedMessage).toContain('Error 1');
      expect(loggedMessage).toContain('Error 2');
      expect(loggedMessage).toContain('Error 3');
    });
  });

  describe('Error in Arrays and Objects', () => {
    it('should serialize errors in arrays', () => {
      const logger = plslog('test');
      const errors = [
        new Error('First error'),
        new Error('Second error'),
        new Error('Third error'),
      ];

      logger.error('Multiple errors', errors);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('First error');
      expect(loggedMessage).toContain('Second error');
      expect(loggedMessage).toContain('Third error');
    });

    it('should serialize errors nested in objects', () => {
      const logger = plslog('test');
      const data = {
        status: 'failed',
        error: new Error('Nested error'),
        metadata: {
          timestamp: Date.now(),
          innerError: new Error('Deep nested error'),
        },
      };

      logger.error('Nested errors', data);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Nested error');
      expect(loggedMessage).toContain('Deep nested error');
    });

    it('should serialize mixed array with errors and other values', () => {
      const logger = plslog('test');
      const mixed = [
        'string value',
        42,
        new Error('Mixed error'),
        { nested: 'object' },
        null,
      ];

      logger.error('Mixed array', mixed);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('string value');
      expect(loggedMessage).toContain('42');
      expect(loggedMessage).toContain('Mixed error');
      expect(loggedMessage).toContain('nested');
    });
  });

  describe('Edge Cases', () => {
    it('should handle error without message', () => {
      const logger = plslog('test');
      const error = new Error();

      logger.error('Empty error', error);

      expect(consoleSpy.error).toHaveBeenCalledTimes(1);
      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('"name"');
      expect(loggedMessage).toContain('Error');
    });

    it('should handle circular reference in error custom properties', () => {
      const logger = plslog('test');
      const error = new Error('Circular error') as any;
      const circular: any = { error };
      circular.self = circular;
      error.circular = circular;

      // Should not throw
      expect(() => {
        logger.error('Circular', error);
      }).not.toThrow();
    });

    it('should handle multiple errors in single log', () => {
      const logger = plslog('test');
      const error1 = new Error('First');
      const error2 = new Error('Second');

      logger.error('Multiple', error1, error2);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('First');
      expect(loggedMessage).toContain('Second');
    });
  });

  describe('Production vs Development', () => {
    it('should configure different settings for production', () => {
      // Simulate production config
      plslog.configure({
        errorSerialization: {
          includeStack: false, // No stack traces in production logs
          stackFrameLimit: 5, // Limit if included
          maxCauseDepth: 3, // Limit cause chain depth
        },
      });

      const logger = plslog('test');
      const error = new Error('Production error');

      logger.error('Prod error', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Production error');
      expect(loggedMessage).not.toContain('stack:');
    });

    it('should allow full error details in development', () => {
      // Simulate development config
      plslog.configure({
        errorSerialization: {
          includeStack: true,
          includeCause: true,
          maxCauseDepth: 10,
        },
      });

      const logger = plslog('test');
      const rootCause = new Error('Root');
      const error = new Error('Dev error', { cause: rootCause });

      logger.error('Dev error', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Dev error');
      expect(loggedMessage).toContain('"stack"');
      expect(loggedMessage).toContain('"cause"');
      expect(loggedMessage).toContain('Root');
    });
  });

  describe('DOMException Support', () => {
    it('should serialize DOMException with code property', () => {
      const logger = plslog('test');

      // Create a DOMException (commonly used in browser APIs)
      const domError = new DOMException('Quota exceeded', 'QuotaExceededError');

      logger.error('Storage error', domError);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('QuotaExceededError');
      expect(loggedMessage).toContain('Quota exceeded');
      expect(loggedMessage).toContain('"code"');
    });

    it('should handle different DOMException types', () => {
      const logger = plslog('test');

      const securityError = new DOMException('Access denied', 'SecurityError');
      const networkError = new DOMException('Network failed', 'NetworkError');
      const abortError = new DOMException('Operation aborted', 'AbortError');

      logger.error('Security', securityError);
      logger.error('Network', networkError);
      logger.error('Abort', abortError);

      expect(consoleSpy.error).toHaveBeenCalledTimes(3);
      expect(consoleSpy.error.mock.calls[0][0]).toContain('SecurityError');
      expect(consoleSpy.error.mock.calls[1][0]).toContain('NetworkError');
      expect(consoleSpy.error.mock.calls[2][0]).toContain('AbortError');
    });

    it('should serialize DOMException in nested objects', () => {
      const logger = plslog('test');
      const data = {
        operation: 'storage',
        error: new DOMException('Storage full', 'QuotaExceededError'),
        timestamp: Date.now(),
      };

      logger.error('Storage operation failed', data);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Storage full');
      expect(loggedMessage).toContain('QuotaExceededError');
      expect(loggedMessage).toContain('"code"');
    });
  });

  describe('Fetch/API Error Serialization', () => {
    const originalFetch = global.fetch;

    afterEach(() => {
      // Restore original fetch after each test
      global.fetch = originalFetch;
    });

    it('should serialize fetch network errors (TypeError)', async () => {
      const logger = plslog('test');

      // Mock fetch to throw a network error (common in browsers)
      global.fetch = vi.fn().mockRejectedValue(
        new TypeError('Failed to fetch')
      );

      try {
        await fetch('https://api.example.com/data');
      } catch (error) {
        logger.error('Fetch network error', error);
      }

      expect(consoleSpy.error).toHaveBeenCalledTimes(1);
      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Failed to fetch');
      expect(loggedMessage).toContain('TypeError');
    });

    it('should serialize fetch HTTP errors with status codes', async () => {
      const logger = plslog('test');

      // Mock fetch to return a failed response
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
      } as Response);

      try {
        const response = await fetch('https://api.example.com/data');
        if (!response.ok) {
          const error = new Error(`HTTP error! status: ${response.status}`);
          (error as any).statusCode = response.status;
          (error as any).statusText = response.statusText;
          throw error;
        }
      } catch (error) {
        logger.error('Fetch HTTP error', error);
      }

      expect(consoleSpy.error).toHaveBeenCalledTimes(1);
      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('HTTP error! status: 404');
      expect(loggedMessage).toContain('404');
      expect(loggedMessage).toContain('Not Found');
    });

    it('should serialize fetch errors with custom properties', async () => {
      const logger = plslog('test');

      const apiError = new Error('API Request Failed') as any;
      apiError.statusCode = 500;
      apiError.endpoint = '/api/users/123';
      apiError.method = 'GET';
      apiError.timestamp = new Date().toISOString();
      apiError.retries = 3;

      logger.error('API error with custom props', apiError);

      expect(consoleSpy.error).toHaveBeenCalledTimes(1);
      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('API Request Failed');
      expect(loggedMessage).toContain('500');
      expect(loggedMessage).toContain('/api/users/123');
      expect(loggedMessage).toContain('GET');
      expect(loggedMessage).toContain('3');
    });

    it('should serialize fetch errors in try/catch blocks', async () => {
      const logger = plslog('test');

      // Mock fetch to throw an error
      global.fetch = vi.fn().mockRejectedValue(
        new Error('Network request failed')
      );

      try {
        const response = await fetch('https://jsonplaceholder.typicode.com/posts/999999');
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        logger.info('API Call Success', data);
      } catch (error) {
        logger.error('API Call Error (try/catch)', error);
      }

      expect(consoleSpy.error).toHaveBeenCalledTimes(1);
      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('API Call Error (try/catch)');
      expect(loggedMessage).toContain('Network request failed');
    });

    it('should serialize fetch timeout errors', async () => {
      const logger = plslog('test');

      // Mock fetch to simulate timeout
      const timeoutError = new Error('Request timeout') as any;
      timeoutError.name = 'TimeoutError';
      timeoutError.code = 'ETIMEDOUT';
      timeoutError.endpoint = '/api/slow-endpoint';

      global.fetch = vi.fn().mockRejectedValue(timeoutError);

      try {
        await fetch('https://api.example.com/slow-endpoint');
      } catch (error) {
        logger.error('Fetch timeout error', error);
      }

      expect(consoleSpy.error).toHaveBeenCalledTimes(1);
      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Request timeout');
      expect(loggedMessage).toContain('TimeoutError');
      expect(loggedMessage).toContain('ETIMEDOUT');
    });

    it('should serialize fetch errors with response body', async () => {
      const logger = plslog('test');

      // Mock fetch to return error response with body
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        statusText: 'Bad Request',
        json: async () => ({ error: 'Invalid request parameters', code: 'INVALID_PARAMS' }),
      } as any);

      try {
        const response = await fetch('https://api.example.com/data');
        if (!response.ok) {
          const body = await response.json() as { error: string; code: string };
          const error = new Error(`API Error: ${body.error}`) as any;
          error.statusCode = response.status;
          error.responseBody = body;
          throw error;
        }
      } catch (error) {
        logger.error('Fetch error with response body', error);
      }

      expect(consoleSpy.error).toHaveBeenCalledTimes(1);
      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('API Error: Invalid request parameters');
      expect(loggedMessage).toContain('400');
      expect(loggedMessage).toContain('responseBody');
    });
  });

  describe('Stack Trace Sanitization', () => {
    it('should sanitize URL parameters with sensitive data', () => {
      plslog.configure({
        errorSerialization: {
          sanitizeStack: true,
        },
      });

      const logger = plslog('test');

      // Create error with stack containing sensitive URL params
      const error = new Error('API failed');
      // Simulate stack trace with sensitive data
      error.stack = `Error: API failed
    at fetch (https://api.example.com/users?token=secret123&apiKey=abc456)
    at getData (https://app.com/api.js?auth=xyz789:10:5)`;

      logger.error('Failed request', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('API failed');
      expect(loggedMessage).not.toContain('secret123');
      expect(loggedMessage).not.toContain('abc456');
      expect(loggedMessage).not.toContain('xyz789');
      expect(loggedMessage).toContain('***REDACTED***');
    });

    it('should sanitize basic auth from URLs', () => {
      plslog.configure({
        errorSerialization: {
          sanitizeStack: true,
        },
      });

      const logger = plslog('test');
      const error = new Error('Auth failed');
      error.stack = `Error: Auth failed
    at request (https://user:password@api.example.com/data)
    at main (app.js:15:3)`;

      logger.error('Request error', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Auth failed');
      expect(loggedMessage).not.toContain('user:password');
      expect(loggedMessage).toContain('***REDACTED***');
    });

    it('should sanitize bearer tokens from stack traces', () => {
      plslog.configure({
        errorSerialization: {
          sanitizeStack: true,
        },
      });

      const logger = plslog('test');
      const error = new Error('Token error');
      error.stack = `Error: Token error
    at authorize (Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.signature)
    at main (app.js:20:5)`;

      logger.error('Authorization error', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Token error');
      expect(loggedMessage).not.toContain('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9');
      expect(loggedMessage).toContain('***REDACTED***');
    });

    it('should use custom sanitization patterns', () => {
      plslog.configure({
        errorSerialization: {
          sanitizeStack: true,
          sanitizePatterns: [
            /userId=\d+/gi,  // Custom pattern to redact user IDs
            /session=[a-f0-9]+/gi,  // Custom pattern for session IDs
          ],
        },
      });

      const logger = plslog('test');
      const error = new Error('Custom sanitization');
      error.stack = `Error: Custom sanitization
    at track (https://analytics.com/track?userId=12345&session=abc123def456)
    at main (app.js:25:10)`;

      logger.error('Tracking error', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Custom sanitization');
      expect(loggedMessage).not.toContain('12345');
      expect(loggedMessage).not.toContain('abc123def456');
      expect(loggedMessage).toContain('***REDACTED***');
    });

    it('should not sanitize when sanitizeStack is false', () => {
      plslog.configure({
        errorSerialization: {
          sanitizeStack: false,  // Explicitly disabled
        },
      });

      const logger = plslog('test');
      const error = new Error('No sanitization');
      error.stack = `Error: No sanitization
    at fetch (https://api.example.com/users?token=visible123)
    at main (app.js:30:5)`;

      logger.error('No sanitization error', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('No sanitization');
      expect(loggedMessage).toContain('visible123');  // Should be visible
      expect(loggedMessage).not.toContain('***REDACTED***');
    });

    it('should sanitize common sensitive parameter names', () => {
      plslog.configure({
        errorSerialization: {
          sanitizeStack: true,
        },
      });

      const logger = plslog('test');
      const error = new Error('Multiple params');
      error.stack = `Error: Multiple params
    at api (https://api.com/v1?password=pass123&secret=sec456&api_key=key789&access_token=tok012&client_secret=cli345)
    at main (app.js:35:8)`;

      logger.error('Multi-param error', error);

      const loggedMessage = consoleSpy.error.mock.calls[0][0];
      expect(loggedMessage).toContain('Multiple params');
      expect(loggedMessage).not.toContain('pass123');
      expect(loggedMessage).not.toContain('sec456');
      expect(loggedMessage).not.toContain('key789');
      expect(loggedMessage).not.toContain('tok012');
      expect(loggedMessage).not.toContain('cli345');
      expect(loggedMessage).toContain('***REDACTED***');
    });
  });
});

