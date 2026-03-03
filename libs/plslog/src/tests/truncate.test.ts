import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import plslog from '../logger';
import Formatter from '../formatter';

describe('Truncate', () => {
  const consoleSpy = {
    debug: vi.spyOn(console, 'debug').mockImplementation(() => {}),
    info: vi.spyOn(console, 'info').mockImplementation(() => {}),
  };

  beforeEach(() => {
    plslog.configure({
      namespaces: '*',
      level: 'debug',
      truncate: undefined,
    });
    consoleSpy.debug.mockClear();
    consoleSpy.info.mockClear();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // ─── Formatter unit tests ─────────────────────────────────────────────────

  describe('Formatter.serializeSpecialObjects - fields', () => {
    it('should limit object fields to N and add marker', () => {
      const obj = { a: 1, b: 2, c: 3, d: 4, e: 5 };
      const result = Formatter.serializeSpecialObjects(obj, 10, 0, { truncate: { fields: 3 } }) as any;
      expect(Object.keys(result)).toContain('a');
      expect(Object.keys(result)).toContain('b');
      expect(Object.keys(result)).toContain('c');
      expect(Object.keys(result)).not.toContain('d');
      expect(Object.keys(result)).not.toContain('e');
      expect(result['...']).toBe('+2 more fields');
    });

    it('should not add marker when field count <= limit', () => {
      const obj = { a: 1, b: 2 };
      const result = Formatter.serializeSpecialObjects(obj, 10, 0, { truncate: { fields: 5 } }) as any;
      expect(result['...']).toBeUndefined();
      expect(result.a).toBe(1);
      expect(result.b).toBe(2);
    });

    it('should apply field truncation at every depth level', () => {
      const obj = { id: 1, nested: { x: 1, y: 2, z: 3 } };
      const result = Formatter.serializeSpecialObjects(obj, 10, 0, { truncate: { fields: 1 } }) as any;
      // Top level: only 'id' shown (fields:1), 'nested' hidden, +1 more
      expect(result.id).toBe(1);
      expect(result.nested).toBeUndefined();
      expect(result['...']).toBe('+1 more fields');
    });

    it('should apply field truncation recursively to nested objects', () => {
      const obj = { id: 1, user: { a: 1, b: 2, c: 3 }, extra: 'x' };
      const result = Formatter.serializeSpecialObjects(obj, 10, 0, { truncate: { fields: 2 } }) as any;
      // Top level: 'id' and 'user' shown, 'extra' hidden
      expect(result.id).toBe(1);
      expect(result.user).toBeDefined();
      expect(result.extra).toBeUndefined();
      expect(result['...']).toBe('+1 more fields');
      // Nested: only 'a' and 'b' shown
      expect(result.user.a).toBe(1);
      expect(result.user.b).toBe(2);
      expect(result.user.c).toBeUndefined();
      expect(result.user['...']).toBe('+1 more fields');
    });
  });

  describe('Formatter.serializeSpecialObjects - string', () => {
    it('should truncate string values longer than limit', () => {
      const obj = { bio: 'A full-stack developer who loves building tools' };
      const result = Formatter.serializeSpecialObjects(obj, 10, 0, { truncate: { string: 10 } }) as any;
      expect(result.bio).toBe('A full-sta... [47 chars]');
    });

    it('should not truncate string values at or below limit', () => {
      const obj = { name: 'hau' };
      const result = Formatter.serializeSpecialObjects(obj, 10, 0, { truncate: { string: 10 } }) as any;
      expect(result.name).toBe('hau');
    });

    it('should truncate strings in nested objects', () => {
      const obj = { user: { bio: 'A'.repeat(200) } };
      const result = Formatter.serializeSpecialObjects(obj, 10, 0, { truncate: { string: 20 } }) as any;
      expect(result.user.bio).toContain('... [200 chars]');
      expect(result.user.bio.length).toBeLessThan(50);
    });
  });

  describe('Formatter.serializeSpecialObjects - array', () => {
    it('should truncate arrays longer than limit and add marker', () => {
      const obj = { items: ['a', 'b', 'c', 'd', 'e', 'f'] };
      const result = Formatter.serializeSpecialObjects(obj, 10, 0, { truncate: { array: 3 } }) as any;
      expect(result.items).toHaveLength(4); // 3 items + marker
      expect(result.items[0]).toBe('a');
      expect(result.items[2]).toBe('c');
      expect(result.items[3]).toBe('... +3 more');
    });

    it('should not add marker when array length <= limit', () => {
      const obj = { items: ['a', 'b'] };
      const result = Formatter.serializeSpecialObjects(obj, 10, 0, { truncate: { array: 5 } }) as any;
      expect(result.items).toHaveLength(2);
      expect(result.items).not.toContain('... +0 more');
    });

    it('should apply array truncation at every depth level', () => {
      const obj = { tags: ['ts', 'react', 'node', 'go'], nested: { list: [1, 2, 3, 4, 5] } };
      const result = Formatter.serializeSpecialObjects(obj, 10, 0, { truncate: { array: 2 } }) as any;
      expect(result.tags).toHaveLength(3); // 2 + marker
      expect(result.tags[2]).toBe('... +2 more');
      expect(result.nested.list).toHaveLength(3); // 2 + marker
      expect(result.nested.list[2]).toBe('... +3 more');
    });
  });

  describe('Formatter.serializeSpecialObjects - combined', () => {
    it('should apply all three dimensions together', () => {
      const obj = {
        id: 1,
        name: 'hau',
        bio: 'A full-stack developer who loves building tools and open source projects',
        tags: ['typescript', 'react', 'node', 'go', 'rust'],
        email: 'hau@example.com',
        role: 'admin',
      };
      const result = Formatter.serializeSpecialObjects(obj, 10, 0, {
        truncate: { fields: 3, string: 30, array: 2 },
      }) as any;

      // fields: only first 3 shown
      expect(result.id).toBe(1);
      expect(result.name).toBe('hau');
      expect(result.bio).toBeDefined();
      expect(result.tags).toBeUndefined(); // field #4, hidden
      expect(result.email).toBeUndefined();
      expect(result['...']).toBe('+3 more fields');

      // string: bio truncated
      expect(result.bio).toContain('... [');
      expect(result.bio).toContain('chars]');
    });
  });

  // ─── Logger integration tests ─────────────────────────────────────────────

  describe('logger.truncate(N) - number shorthand', () => {
    it('should limit object fields to N', () => {
      const logger = plslog('test');
      logger.truncate(2).debug('User', {
        id: 1, name: 'hau', email: 'hau@x.com', role: 'admin',
      });

      const msg = consoleSpy.debug.mock.calls[0][0];
      expect(msg).toContain('id');
      expect(msg).toContain('name');
      expect(msg).toContain('+2 more fields');
      expect(msg).not.toContain('email');
      expect(msg).not.toContain('role');
    });
  });

  describe('logger.truncate({ fields })', () => {
    it('should show the +N more fields marker', () => {
      const logger = plslog('test');
      logger.truncate({ fields: 3 }).info('User', {
        a: 1, b: 2, c: 3, d: 4, e: 5,
      });

      const msg = consoleSpy.info.mock.calls[0][0];
      expect(msg).toContain('+2 more fields');
    });

    it('should not add marker when fields <= limit', () => {
      const logger = plslog('test');
      logger.truncate({ fields: 10 }).debug('User', { id: 1, name: 'hau' });

      const msg = consoleSpy.debug.mock.calls[0][0];
      expect(msg).not.toContain('more fields');
    });
  });

  describe('logger.truncate({ string })', () => {
    it('should truncate long string values with [N chars] suffix', () => {
      const logger = plslog('test');
      const longString = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit';
      logger.truncate({ string: 20 }).debug('Article', { content: longString });

      const msg = consoleSpy.debug.mock.calls[0][0];
      expect(msg).toContain('... [');
      expect(msg).toContain('chars]');
      expect(msg).not.toContain('consectetur');
    });

    it('should not truncate strings within limit', () => {
      const logger = plslog('test');
      logger.truncate({ string: 100 }).debug('User', { name: 'hau' });

      const msg = consoleSpy.debug.mock.calls[0][0];
      expect(msg).toContain('hau');
      expect(msg).not.toContain('chars]');
    });
  });

  describe('logger.truncate({ array })', () => {
    it('should truncate arrays and show +N more marker', () => {
      const logger = plslog('test');
      logger.truncate({ array: 3 }).debug('Response', {
        status: 200,
        items: ['apple', 'banana', 'cherry', 'date', 'elderberry'],
      });

      const msg = consoleSpy.debug.mock.calls[0][0];
      expect(msg).toContain('apple');
      expect(msg).toContain('cherry');
      expect(msg).toContain('+2 more');
      expect(msg).not.toContain('date');
      expect(msg).not.toContain('elderberry');
    });

    it('should not add marker when array length <= limit', () => {
      const logger = plslog('test');
      logger.truncate({ array: 10 }).debug('Data', { items: [1, 2, 3] });

      const msg = consoleSpy.debug.mock.calls[0][0];
      expect(msg).not.toContain('more');
    });
  });

  describe('state reset', () => {
    it('should reset truncate after each log', () => {
      const logger = plslog('test');

      // First log with truncate
      logger.truncate(2).debug('First', { a: 1, b: 2, c: 3, d: 4 });
      // Second log without truncate — should show all fields
      logger.debug('Second', { a: 1, b: 2, c: 3, d: 4 });

      const first = consoleSpy.debug.mock.calls[0][0];
      const second = consoleSpy.debug.mock.calls[1][0];

      expect(first).toContain('more fields');
      expect(second).not.toContain('more fields');
      expect(second).toContain('d');
    });
  });

  describe('composition with pick', () => {
    it('should pick first, then truncate the result', () => {
      const logger = plslog('test');
      // pick 4 fields, then truncate to 2 → only 2 visible + marker
      logger
        .pick(['id', 'name', 'email', 'role'])
        .truncate({ fields: 2 })
        .debug('User', { id: 1, name: 'hau', email: 'h@x.com', role: 'admin', extra: 'hidden' });

      const msg = consoleSpy.debug.mock.calls[0][0];
      expect(msg).toContain('id');
      expect(msg).toContain('name');
      expect(msg).toContain('+2 more fields'); // 4 picked - 2 shown = 2 hidden
      expect(msg).not.toContain('email');
      expect(msg).not.toContain('extra');
    });
  });

  describe('composition with omit', () => {
    it('should omit counts toward field visibility, truncate the rest', () => {
      const logger = plslog('test');
      // all 4 fields pass omit (password is redacted but still visible)
      // truncate to 2 visible
      logger
        .omit(['password'])
        .truncate({ fields: 2 })
        .debug('User', { id: 1, name: 'hau', password: 's', email: 'h@x.com' });

      const msg = consoleSpy.debug.mock.calls[0][0];
      expect(msg).toContain('id');
      expect(msg).toContain('name');
      expect(msg).toContain('+2 more fields');
    });
  });

  describe('global config truncate', () => {
    it('should apply truncate from global config', () => {
      plslog.configure({ truncate: { fields: 2 } });
      const logger = plslog('test');
      logger.debug('User', { a: 1, b: 2, c: 3, d: 4 });

      const msg = consoleSpy.debug.mock.calls[0][0];
      expect(msg).toContain('+2 more fields');
    });

    it('per-log truncate overrides global config', () => {
      plslog.configure({ truncate: { fields: 1 } });
      const logger = plslog('test');
      logger.truncate({ fields: 3 }).debug('User', { a: 1, b: 2, c: 3, d: 4 });

      const msg = consoleSpy.debug.mock.calls[0][0];
      // per-log fields:3 → only 'd' hidden
      expect(msg).toContain('+1 more fields');
      expect(msg).not.toContain('+3 more');
    });
  });

  describe('instance config truncate', () => {
    it('should apply truncate from instance options', () => {
      const logger = plslog({ namespace: 'test', truncate: { fields: 2 } });
      logger.debug('User', { a: 1, b: 2, c: 3, d: 4 });

      const msg = consoleSpy.debug.mock.calls[0][0];
      expect(msg).toContain('+2 more fields');
    });

    it('per-log truncate overrides instance default', () => {
      const logger = plslog({ namespace: 'test', truncate: { fields: 1 } });
      logger.truncate({ fields: 3 }).debug('User', { a: 1, b: 2, c: 3, d: 4 });

      const msg = consoleSpy.debug.mock.calls[0][0];
      expect(msg).toContain('+1 more fields'); // 4 - 3 = 1 hidden
    });

    it('instance overrides global', () => {
      plslog.configure({ truncate: { fields: 1 } });
      const logger = plslog({ namespace: 'test', truncate: { fields: 3 } });
      logger.debug('User', { a: 1, b: 2, c: 3, d: 4 });

      const msg = consoleSpy.debug.mock.calls[0][0];
      expect(msg).toContain('+1 more fields'); // 4 - 3 = 1 hidden
    });
  });
});
