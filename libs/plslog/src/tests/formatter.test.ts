import { describe, it, expect } from 'vitest';
import Formatter from '../formatter';
import { isBase64 } from '../utils/validates';

describe('isBase64()', () => {
  it('should return true for a valid png data URL', () => {
    expect(isBase64('data:image/png;base64,abc123==')).toBe(true);
  });

  it('should return true for a jpeg data URL', () => {
    expect(isBase64('data:image/jpeg;base64,/9j/4AAQSkZJRgAB')).toBe(true);
  });

  it('should return true for a gif data URL', () => {
    expect(isBase64('data:image/gif;base64,R0lGODlhAQAB')).toBe(true);
  });

  it('should return false for a plain string', () => {
    expect(isBase64('hello world')).toBe(false);
  });

  it('should return false for a plain URL', () => {
    expect(isBase64('https://example.com/image.png')).toBe(false);
  });

  it('should return false for a data URL without base64', () => {
    expect(isBase64('data:text/plain,hello world')).toBe(false);
  });

  it('should return false for null', () => {
    expect(isBase64(null)).toBe(false);
  });

  it('should return false for undefined', () => {
    expect(isBase64(undefined)).toBe(false);
  });

  it('should return false for strings shorter than 18 chars', () => {
    // 'data:image/;base64,' is exactly 19 chars - minimum valid
    // 17 chars should fail
    expect(isBase64('data:image/;base6')).toBe(false);
  });

  it('should return false for an ArrayBuffer', () => {
    expect(isBase64(new ArrayBuffer(8))).toBe(false);
  });

  it('should return false for empty string', () => {
    expect(isBase64('')).toBe(false);
  });
});

describe('Formatter', () => {
  describe('formatBase64String()', () => {
    it('should wrap result in [base64: ... (length: N)] notation', () => {
      const result = Formatter.formatBase64String('abc', 20);
      expect(result).toMatch(/^\[base64: .+ \(length: \d+\)\]$/);
    });

    it('should include the full string when shorter than 2x previewLength', () => {
      const short = 'abc123';
      const result = Formatter.formatBase64String(short, 10);
      expect(result).toContain('abc123');
      expect(result).not.toContain('...');
    });

    it('should truncate long strings with ellipsis', () => {
      const long = 'A'.repeat(100);
      const result = Formatter.formatBase64String(long, 10);
      expect(result).toContain('...');
      expect(result).toContain('length: 100');
    });

    it('should show start and end characters of long base64', () => {
      const long = 'STARTX' + 'M'.repeat(50) + 'XENDDD';
      const result = Formatter.formatBase64String(long, 6);
      expect(result).toContain('STARTX');
      expect(result).toContain('XENDDD');
    });

    it('should preserve data URL prefix', () => {
      const dataUrl = 'data:image/png;base64,' + 'A'.repeat(100);
      const result = Formatter.formatBase64String(dataUrl, 10);
      expect(result).toContain('data:image/png;base64,');
    });

    it('should report the total length including the prefix', () => {
      const str = 'data:image/png;base64,ABC';
      const result = Formatter.formatBase64String(str, 5);
      expect(result).toContain(`length: ${str.length}`);
    });
  });

  describe('getFilteredValue()', () => {
    describe("mode: 'redact'", () => {
      it('should return default replacement string', () => {
        expect(Formatter.getFilteredValue('secret', 'redact')).toBe('***REDACTED***');
      });

      it('should return custom replacement string', () => {
        expect(Formatter.getFilteredValue('secret', 'redact', '[HIDDEN]')).toBe('[HIDDEN]');
      });

      it('should be the default mode when mode is omitted', () => {
        expect(Formatter.getFilteredValue('secret')).toBe('***REDACTED***');
      });
    });

    describe("mode: 'hide'", () => {
      it('should return undefined for strings', () => {
        expect(Formatter.getFilteredValue('secret', 'hide')).toBeUndefined();
      });

      it('should return undefined for objects', () => {
        expect(Formatter.getFilteredValue({ a: 1 }, 'hide')).toBeUndefined();
      });

      it('should return undefined for arrays', () => {
        expect(Formatter.getFilteredValue([1, 2], 'hide')).toBeUndefined();
      });

      it('should return undefined for numbers', () => {
        expect(Formatter.getFilteredValue(42, 'hide')).toBeUndefined();
      });
    });

    describe("mode: 'type'", () => {
      it('should return [string] for strings', () => {
        expect(Formatter.getFilteredValue('hello', 'type')).toBe('[string]');
      });

      it('should return [number] for numbers', () => {
        expect(Formatter.getFilteredValue(42, 'type')).toBe('[number]');
      });

      it('should return [boolean] for booleans', () => {
        expect(Formatter.getFilteredValue(true, 'type')).toBe('[boolean]');
        expect(Formatter.getFilteredValue(false, 'type')).toBe('[boolean]');
      });

      it('should return [object] for plain objects', () => {
        expect(Formatter.getFilteredValue({ key: 'val' }, 'type')).toBe('[object]');
      });

      it('should return [Array(N)] for arrays', () => {
        expect(Formatter.getFilteredValue([1, 2, 3], 'type')).toBe('[Array(3)]');
      });

      it('should return [Array(0)] for empty arrays', () => {
        expect(Formatter.getFilteredValue([], 'type')).toBe('[Array(0)]');
      });

      it('should return [null] for null', () => {
        expect(Formatter.getFilteredValue(null, 'type')).toBe('[null]');
      });

      it('should return [undefined] for undefined', () => {
        expect(Formatter.getFilteredValue(undefined, 'type')).toBe('[undefined]');
      });
    });

    describe("mode: 'length'", () => {
      it('should return [N chars] for strings', () => {
        expect(Formatter.getFilteredValue('hello', 'length')).toBe('[5 chars]');
      });

      it('should return [0 chars] for empty string', () => {
        expect(Formatter.getFilteredValue('', 'length')).toBe('[0 chars]');
      });

      it('should return [N items] for arrays', () => {
        expect(Formatter.getFilteredValue([1, 2, 3], 'length')).toBe('[3 items]');
      });

      it('should return [0 items] for empty arrays', () => {
        expect(Formatter.getFilteredValue([], 'length')).toBe('[0 items]');
      });

      it('should return [N keys] for objects', () => {
        expect(Formatter.getFilteredValue({ a: 1, b: 2 }, 'length')).toBe('[2 keys]');
      });

      it('should return [0 keys] for empty objects', () => {
        expect(Formatter.getFilteredValue({}, 'length')).toBe('[0 keys]');
      });

      it('should return type fallback for numbers', () => {
        expect(Formatter.getFilteredValue(42, 'length')).toBe('[number]');
      });

      it('should return type fallback for booleans', () => {
        expect(Formatter.getFilteredValue(true, 'length')).toBe('[boolean]');
      });
    });
  });

  describe('serializeSpecialObjects() - maxDepth', () => {
    it('should return [Max Depth Reached] when depth exceeds maxDepth', () => {
      const nested = { a: { b: { c: 'deep' } } };
      const result = Formatter.serializeSpecialObjects(nested, 1);
      // With maxDepth=1: depth 0 and 1 are processed, depth 2 hits the limit
      expect(JSON.stringify(result)).toContain('[Max Depth Reached]');
    });

    it('should serialize normally when within maxDepth', () => {
      const obj = { a: { b: 'value' } };
      const result = Formatter.serializeSpecialObjects(obj, 5) as any;
      expect(result.a.b).toBe('value');
    });

    it('should return [Max Depth Reached] for the direct child when maxDepth is 0', () => {
      const obj = { nested: { key: 'value' } };
      const result = Formatter.serializeSpecialObjects(obj, 0) as any;
      expect(result.nested).toBe('[Max Depth Reached]');
    });
  });

  describe('formatObj() with primitive args', () => {
    it('should return empty string for no args', () => {
      expect(Formatter.formatObj([])).toBe('');
    });

    it('should format a number arg', () => {
      expect(Formatter.formatObj([42])).toBe('42');
    });

    it('should format a boolean true', () => {
      expect(Formatter.formatObj([true])).toBe('true');
    });

    it('should format a boolean false', () => {
      expect(Formatter.formatObj([false])).toBe('false');
    });

    it('should format null', () => {
      expect(Formatter.formatObj([null])).toBe('null');
    });

    it('should format a plain string', () => {
      expect(Formatter.formatObj(['hello world'])).toBe('hello world');
    });

    it('should join multiple primitive args with a space', () => {
      expect(Formatter.formatObj([1, 2, 3])).toBe('1 2 3');
    });

    it('should detect and format a base64 string arg', () => {
      const b64 = 'data:image/png;base64,' + 'A'.repeat(50);
      const result = Formatter.formatObj([b64]);
      expect(result).toContain('[base64:');
    });

    it('should format a base64 string inside an object value', () => {
      const b64 = 'data:image/png;base64,' + 'A'.repeat(50);
      const result = Formatter.formatObj([{ img: b64 }]);
      expect(result).toContain('[base64:');
    });

    it('should handle mixed primitives and object args', () => {
      const result = Formatter.formatObj(['status:', { code: 200 }]);
      expect(result).toContain('status:');
      expect(result).toContain('code');
      expect(result).toContain('200');
    });
  });
});
