import { isBase64 } from './utils/validates';
import {
  format as prettyFormat,
  Options as PrettyFormatOptions
} from 'pretty-format';

/**
 * Handles formatting of log messages, including base64 strings, objects, and arrays
 */
export default class Formatter {
  /**
   * Format base64 string for logging
   */
  static formatBase64String(str: string, previewLength: number = 20): string {
    const length = str.length;

    // Extract base64 part if it's a data URL
    let base64Part = str;
    let prefix = '';
    if (str.includes(',') && str.includes('base64')) {
      const parts = str.split(',');
      if (parts.length === 2 && parts[0].includes('base64')) {
        prefix = parts[0] + ',';
        base64Part = parts[1];
      }
    }

    const base64Length = base64Part.length;

    if (base64Length <= previewLength * 2) {
      return `[base64: ${prefix}${base64Part} (length: ${length})]`;
    }
    const start = base64Part.substring(0, previewLength);
    const end = base64Part.substring(base64Length - previewLength);
    return `[base64: ${prefix}${start}...${end} (length: ${length})]`;
  }

  /**
   * Helper to serialize Blob and File objects for logging
   */
  static serializeSpecialObjects(obj: any, maxDepth: number = 10, currentDepth: number = 0): any {
    if (currentDepth > maxDepth) return '[Max Depth Reached]';

    // Handle base64 strings
    if (typeof obj === 'string' && isBase64(obj)) {
      return this.formatBase64String(obj);
    }

    if (obj instanceof Blob) {
      return {
        size: obj.size,
        type: obj.type,
      };
    }

    if (obj instanceof File) {
      return {
        name: obj.name,
        size: obj.size,
        type: obj.type,
        lastModified: obj.lastModified,
      };
    }

    if (Array.isArray(obj)) {
      return obj.map(item => this.serializeSpecialObjects(item, maxDepth, currentDepth + 1));
    }

    if (obj !== null && typeof obj === 'object') {
      const serialized: Record<string, any> = {};
      for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
          serialized[key] = this.serializeSpecialObjects(obj[key], maxDepth, currentDepth + 1);
        }
      }
      return serialized;
    }

    return obj;
  }

  /**
   * Custom format function with pretty-format for objects/arrays
   */
  static formatObj(args: unknown[], options?: Partial<PrettyFormatOptions>): string {
    if (args.length === 0) {
      return '';
    }

    const formattedArgs = args.map((arg: unknown) => {
      const isObject = typeof arg === 'object' && arg !== null && !Array.isArray(arg);
      const isArray = Array.isArray(arg);

      if (isObject || isArray) {
        // Serialize Blob/File objects before formatting
        const maxDepth = options?.maxDepth ?? 5;
        const serialized = this.serializeSpecialObjects(arg, maxDepth);

        // For objects and arrays, format them on a new line
        const formatted = prettyFormat(serialized, {
          ...options,
          indent: options?.indent ?? 2,
          maxDepth: maxDepth,
          // Remove Object and Array labels
          printFunctionName: false,
          printBasicPrototype: false
        });

        // Remove "Object" and "Array" labels from the output
        const cleaned = formatted
          .replace(/^Object\s*/, '')
          .replace(/^Array\s*/, '')
          .replace(/\nObject\s*/g, '\n')
          .replace(/\nArray\s*/g, '\n');

        // Add newline before the object/array
        return '\n' + cleaned;
      }
      else {
        // For primitive values, check if it's a base64 string
        const stringValue = String(arg);
        if (isBase64(stringValue)) {
          return this.formatBase64String(stringValue);
        }
        return stringValue;
      }
    });

    return formattedArgs.join(' ');
  }
}
