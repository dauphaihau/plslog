import { isBase64 } from './utils/validates';
import {
  format as prettyFormat,
  Options as PrettyFormatOptions
} from 'pretty-format';
import type { FilterFieldConfig, FilterMode, FormatterOptions } from './types';

/**
 * Handles formatting of log messages, including base64 strings, objects, and arrays
 */
export default class Formatter {
  /**
   * Check if a field should be filtered based on configured rules
   */
  static shouldFilterField(
    key: string,
    value: any,
    path: string[],
    filterFields?: FilterFieldConfig[]
  ): boolean {
    if (!filterFields || filterFields.length === 0) {
      return false;
    }

    for (const filter of filterFields) {
      // String exact match
      if (typeof filter === 'string' && key === filter) {
        return true;
      }

      // RegExp match
      if (filter instanceof RegExp && filter.test(key)) {
        return true;
      }

      // Function predicate - returns true if should filter (predicate returns false)
      if (typeof filter === 'function') {
        const shouldShow = filter(key, value, path);
        if (shouldShow === false) {
          return true; // Filter this field
        }
      }
    }

    return false;
  }

  /**
   * Check if a field should be included based on pick/omit rules
   */
  static shouldIncludeField(
    key: string,
    value: any,
    path: string[],
    options?: {
      pick?: string[];
      omit?: FilterFieldConfig[];
    }
  ): { include: boolean; filtered: boolean } {
    // If pick is specified, only include fields in the pick list
    if (options?.pick && options.pick.length > 0) {
      // Build full path, filtering out array indices for comparison
      const pathWithoutIndices = path.filter(p => !p.startsWith('['));
      const fullPath = [...pathWithoutIndices, key].join('.');

      // Check if current path or any parent path matches pick patterns
      const isInPickList = options.pick.some(pickPath => {
        // Support wildcards: 'user.*' matches 'user.name', 'user.email'
        if (pickPath.endsWith('.*')) {
          const prefix = pickPath.slice(0, -2);
          // Match if fullPath starts with prefix
          return fullPath.startsWith(prefix + '.') || fullPath === prefix;
        }

        // For simple field names (no dots), match against the key directly
        // This handles array elements: pick(['name']) should work on [{name: 'John'}]
        if (!pickPath.includes('.') && key === pickPath) {
          return true;
        }

        // Exact match or parent match
        // 'user.name' should match when pickPath is 'user.name'
        // 'user' should be included when pickPath is 'user.name' (parent)
        if (fullPath === pickPath) {
          return true;
        }

        // Check if this is a parent of a picked path
        // e.g., path='user', pickPath='user.name' -> include 'user'
        if (pickPath.startsWith(fullPath + '.')) {
          return true;
        }

        // Check if this is a child of a picked path
        // e.g., path='user.profile.name', pickPath='user.profile' -> include 'name'
        if (fullPath.startsWith(pickPath + '.')) {
          return true;
        }

        return false;
      });

      if (!isInPickList) {
        return { include: false, filtered: false }; // Hide completely
      }
    }

    // Check omit rules
    if (options?.omit && options.omit.length > 0) {
      const shouldOmit = this.shouldFilterField(key, value, path, options.omit);
      if (shouldOmit) {
        return { include: true, filtered: true }; // Include but mark as filtered
      }
    }

    return { include: true, filtered: false };
  }

  /**
   * Get the replacement value for a filtered field
   */
  static getFilteredValue(
    value: any,
    mode: FilterMode = 'redact',
    replacement: string = '***REDACTED***'
  ): any {
    switch (mode) {
      case 'redact':
        return replacement;

      case 'type':
        if (value === null) return '[null]';
        if (value === undefined) return '[undefined]';
        if (Array.isArray(value)) return `[Array(${value.length})]`;
        return `[${typeof value}]`;

      case 'length':
        if (typeof value === 'string') return `[${value.length} chars]`;
        if (Array.isArray(value)) return `[${value.length} items]`;
        if (typeof value === 'object' && value !== null) {
          return `[${Object.keys(value).length} keys]`;
        }
        return `[${typeof value}]`;

      case 'hide':
        return undefined; // Will be removed by caller

      default:
        return replacement;
    }
  }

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
  static serializeSpecialObjects(
    obj: any,
    maxDepth: number = 10,
    currentDepth: number = 0,
    filterOptions?: {
      pick?: string[];
      omit?: FilterFieldConfig[];
      filterFields?: FilterFieldConfig[];
      filterMode?: FilterMode;
      filterReplacement?: string;
      globalFilterMode?: FilterMode;
      globalFilterReplacement?: string;
    },
    currentPath: string[] = []
  ): any {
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
      return obj.map((item, index) =>
        this.serializeSpecialObjects(
          item,
          maxDepth,
          currentDepth + 1,
          filterOptions,
          [...currentPath, `[${index}]`]
        )
      );
    }

    if (obj !== null && typeof obj === 'object') {
      const serialized: Record<string, any> = {};

      for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
          const value = obj[key];
          const newPath = [...currentPath, key];

          // Check if field should be included (pick/omit logic from per-log options)
          const { include, filtered } = this.shouldIncludeField(
            key,
            value,
            currentPath,
            filterOptions
          );

          if (!include) {
            continue; // Skip this field entirely (pick logic)
          }

          // Check global filterFields (always applied)
          let isGloballyFiltered = false;
          if (filterOptions?.filterFields && filterOptions.filterFields.length > 0) {
            isGloballyFiltered = this.shouldFilterField(key, value, currentPath, filterOptions.filterFields);
          }

          if (isGloballyFiltered) {
            // Global filter - use global filter mode
            const filteredValue = this.getFilteredValue(
              value,
              filterOptions?.globalFilterMode,
              filterOptions?.globalFilterReplacement
            );

            if (filteredValue !== undefined) {
              serialized[key] = filteredValue;
            }
          } else if (filtered) {
            // Per-log filter - use per-log filter mode
            const filteredValue = this.getFilteredValue(
              value,
              filterOptions?.filterMode,
              filterOptions?.filterReplacement
            );

            if (filteredValue !== undefined) {
              serialized[key] = filteredValue;
            }
          } else {
            // Recursively serialize
            serialized[key] = this.serializeSpecialObjects(
              value,
              maxDepth,
              currentDepth + 1,
              filterOptions,
              newPath
            );
          }
        }
      }
      return serialized;
    }

    return obj;
  }

  /**
   * Custom format function with pretty-format for objects/arrays
   */
  static formatObj(args: unknown[], options?: FormatterOptions): string {
    if (args.length === 0) {
      return '';
    }

    const formattedArgs = args.map((arg: unknown) => {
      const isObject = typeof arg === 'object' && arg !== null && !Array.isArray(arg);
      const isArray = Array.isArray(arg);

      if (isObject || isArray) {
        // Serialize Blob/File objects before formatting
        const maxDepth = options?.maxDepth ?? 5;
        const serialized = this.serializeSpecialObjects(
          arg,
          maxDepth,
          0,
          {
            pick: options?.pick,
            omit: options?.omit,
            filterFields: options?.filterFields,
            filterMode: options?.filterMode,
            filterReplacement: options?.filterReplacement,
            globalFilterMode: options?.globalFilterMode,
            globalFilterReplacement: options?.globalFilterReplacement,
          }
        );

        // For objects and arrays, format them on a new line
        const formatted = prettyFormat(serialized, {
          indent: 2,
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
