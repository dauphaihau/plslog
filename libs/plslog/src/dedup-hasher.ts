import type { LogLevel } from './types';

/**
 * Generates a hash key for deduplication based on log level, message, and arguments
 */
class DedupHasher {
  /**
   * Default hash function - simple string concatenation
   * For better performance, we use a simple approach rather than crypto hashing
   */
  static generateKey(level: LogLevel, message: string, args: unknown[]): string {
    // Serialize args to string for comparison
    const argsString = this.serializeArgs(args);
    return `${level}:${message}:${argsString}`;
  }

  /**
   * Serialize arguments to a consistent string representation
   */
  private static serializeArgs(args: unknown[]): string {
    if (args.length === 0) return '';

    try {
      // Use JSON.stringify with replacer to handle special cases
      return JSON.stringify(args, (key, value) => {
        // Handle functions
        if (typeof value === 'function') {
          return '[Function]';
        }
        // Handle symbols
        if (typeof value === 'symbol') {
          return value.toString();
        }
        // Handle undefined
        if (value === undefined) {
          return '[undefined]';
        }
        return value;
      });
    }
    catch (error) {
      // Fallback for circular references or other serialization issues
      return String(args);
    }
  }
}

export default DedupHasher;
