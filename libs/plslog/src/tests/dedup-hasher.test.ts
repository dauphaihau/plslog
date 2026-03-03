import { describe, it, expect } from 'vitest';
import DedupHasher from '../dedup-hasher';

describe('DedupHasher', () => {
  describe('generateKey()', () => {
    it('should return a string', () => {
      const key = DedupHasher.generateKey('debug', 'hello', []);
      expect(typeof key).toBe('string');
    });

    it('should include level in key', () => {
      const key = DedupHasher.generateKey('warn', 'msg', []);
      expect(key).toContain('warn');
    });

    it('should include message in key', () => {
      const key = DedupHasher.generateKey('debug', 'my message', []);
      expect(key).toContain('my message');
    });

    it('should produce identical keys for identical inputs', () => {
      const key1 = DedupHasher.generateKey('debug', 'hello', [{ a: 1 }]);
      const key2 = DedupHasher.generateKey('debug', 'hello', [{ a: 1 }]);
      expect(key1).toBe(key2);
    });

    it('should produce different keys for different levels', () => {
      const key1 = DedupHasher.generateKey('debug', 'msg', []);
      const key2 = DedupHasher.generateKey('info', 'msg', []);
      expect(key1).not.toBe(key2);
    });

    it('should produce different keys for different messages', () => {
      const key1 = DedupHasher.generateKey('debug', 'msg1', []);
      const key2 = DedupHasher.generateKey('debug', 'msg2', []);
      expect(key1).not.toBe(key2);
    });

    it('should produce different keys for different args', () => {
      const key1 = DedupHasher.generateKey('debug', 'msg', [{ a: 1 }]);
      const key2 = DedupHasher.generateKey('debug', 'msg', [{ a: 2 }]);
      expect(key1).not.toBe(key2);
    });

    it('should handle empty args', () => {
      const key = DedupHasher.generateKey('debug', 'msg', []);
      expect(key).toBeTruthy();
    });

    it('should handle multiple args', () => {
      const key = DedupHasher.generateKey('debug', 'msg', ['a', 'b', { c: 3 }]);
      expect(typeof key).toBe('string');
      expect(key.length).toBeGreaterThan(0);
    });

    it('should serialize functions as [Function]', () => {
      const key = DedupHasher.generateKey('debug', 'msg', [() => {}]);
      expect(key).toContain('[Function]');
    });

    it('should produce the same key for any two different functions', () => {
      const key1 = DedupHasher.generateKey('debug', 'msg', [() => 1]);
      const key2 = DedupHasher.generateKey('debug', 'msg', [() => 2]);
      expect(key1).toBe(key2);
    });

    it('should serialize symbols as their string representation', () => {
      const key = DedupHasher.generateKey('debug', 'msg', [Symbol('test')]);
      expect(key).toContain('Symbol(test)');
    });

    it('should serialize undefined as [undefined]', () => {
      const key = DedupHasher.generateKey('debug', 'msg', [undefined]);
      expect(key).toContain('[undefined]');
    });

    it('should handle circular references without throwing', () => {
      const obj: any = { name: 'circular' };
      obj.self = obj;
      expect(() => {
        DedupHasher.generateKey('debug', 'msg', [obj]);
      }).not.toThrow();
    });

    it('should produce a consistent key for circular reference args', () => {
      const obj: any = { name: 'circular' };
      obj.self = obj;
      const key1 = DedupHasher.generateKey('debug', 'msg', [obj]);
      const key2 = DedupHasher.generateKey('debug', 'msg', [obj]);
      expect(key1).toBe(key2);
    });

    it('should produce different keys when args order differs', () => {
      const key1 = DedupHasher.generateKey('debug', 'msg', ['a', 'b']);
      const key2 = DedupHasher.generateKey('debug', 'msg', ['b', 'a']);
      expect(key1).not.toBe(key2);
    });
  });
});
