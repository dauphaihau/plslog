import { isBase64 } from './utils/validates';
import prettyFormatModule from 'pretty-format';
import type { Options as PrettyFormatOptions } from 'pretty-format';

// ESM/CJS interop: some bundlers resolve the default import as the module object
const prettyFormat: typeof prettyFormatModule = (
  typeof prettyFormatModule === 'function'
    ? prettyFormatModule
    : (prettyFormatModule as any).format
) as typeof prettyFormatModule;
import type { FilterFieldConfig, FilterMode, FormatterOptions, ErrorSerializationConfig, TruncateConfig } from './types';

/**
 * Type representing a serialized error object
 */
type SerializedError = {
  name: string;
  message: string;
  code?: number;
  stack?: string;
  cause?: SerializedError | unknown;
  errors?: Array<SerializedError | unknown>;
  [key: string]: unknown;
};

// Module-level constant for excluded error properties (avoid array creation in hot path)
const EXCLUDED_ERROR_PROPS = new Set(['name', 'message', 'stack', 'cause']);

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
   * Sanitize sensitive data from stack traces
   */
  static sanitizeStackTrace(stack: string, customPatterns?: RegExp[]): string {
    // Combine default patterns into one regex to avoid multiple string allocations
    // Pattern 1: URL params with tokens/secrets
    // Pattern 2: Basic auth in URLs (user:pass@domain)
    // Pattern 3: Bearer tokens
    const combinedDefaultPattern = /([?&])(token|key|secret|password|auth|api[_-]?key|access[_-]?token|client[_-]?secret)=[^&\s)#]*|\/\/[^/]*:[^@]*@|(bearer\s+)[a-zA-Z0-9\-._~+/]+=*/gi;

    // Apply combined default pattern in one pass
    let sanitized = stack.replace(combinedDefaultPattern, (match, urlParam, _tokenKey, bearer) => {
      // urlParam: capture group 1 from pattern 1 (?& prefix)
      // bearer: capture group 3 from pattern 3 (bearer prefix)
      if (urlParam) {
        return `${urlParam}***REDACTED***`;
      }
      if (bearer) {
        return `${bearer}***REDACTED***`;
      }
      return '***REDACTED***';
    });

    // Apply custom patterns separately if provided
    if (customPatterns && customPatterns.length > 0) {
      for (const pattern of customPatterns) {
        sanitized = sanitized.replace(pattern, (match, p1) => {
          if (p1) {
            return `${p1}***REDACTED***`;
          }
          return '***REDACTED***';
        });
      }
    }

    return sanitized;
  }

  /**
   * Serialize Error objects with all relevant properties (name, message, stack, cause)
   */
  static serializeError(
    error: Error,
    config?: ErrorSerializationConfig,
    currentDepth: number = 0
  ): SerializedError | string {
    const maxCauseDepth = config?.maxCauseDepth ?? 10;
    if (currentDepth > maxCauseDepth) {
      return '[Max Cause Depth Reached]';
    }

    const includeStack = config?.includeStack ?? true;
    const includeCause = config?.includeCause ?? true;
    const stackFrameLimit = config?.stackFrameLimit;
    const sanitizeStack = config?.sanitizeStack ?? false;

    const serialized: SerializedError = {
      name: error.name,
      message: error.message,
    };

    // Handle DOMException-specific properties
    if ('code' in error) {
      const errorWithCode = error as Error & { code?: number };
      if (typeof errorWithCode.code === 'number') {
        serialized.code = errorWithCode.code;
      }
    }

    // Include stack trace (can be large, consider truncating in production)
    if (includeStack && error.stack) {
      let stack = error.stack;

      // Sanitize sensitive data from stack trace
      if (sanitizeStack) {
        stack = this.sanitizeStackTrace(stack, config?.sanitizePatterns);
      }

      // Truncate stack if stackFrameLimit is specified
      if (stackFrameLimit !== undefined && stackFrameLimit > 0) {
        const lines = stack.split('\n');
        if (lines.length > stackFrameLimit) {
          stack = lines.slice(0, stackFrameLimit).join('\n') + '\n... (truncated)';
        }
      }

      serialized.stack = stack;
    }

    // Handle Error.cause (ES2022 feature)
    if (includeCause && error.cause !== undefined) {
      if (error.cause instanceof Error) {
        const serializedCause = this.serializeError(error.cause, config, currentDepth + 1);
        serialized.cause = typeof serializedCause === 'string'
          ? { name: 'Error', message: serializedCause }
          : serializedCause;
      } else {
        // Cause can be any value, not just Error
        serialized.cause = error.cause;
      }
    }

    // Include any custom properties added to the error
    for (const key in error) {
      if (Object.prototype.hasOwnProperty.call(error, key)) {
        if (!EXCLUDED_ERROR_PROPS.has(key)) {
          const errorWithCustomProps = error as Error & Record<string, unknown>;
          serialized[key] = errorWithCustomProps[key];
        }
      }
    }

    // Handle AggregateError (contains multiple errors)
    if (error.name === 'AggregateError' && 'errors' in error) {
      const aggregateError = error as Error & { errors?: unknown[] };
      if (Array.isArray(aggregateError.errors)) {
        serialized.errors = aggregateError.errors.map((e: unknown): SerializedError | unknown => {
          if (e instanceof Error) {
            const serializedErr = this.serializeError(e, config, currentDepth + 1);
            return typeof serializedErr === 'string' ? { name: 'Error', message: serializedErr } : serializedErr;
          }
          return e;
        });
      }
    }

    return serialized;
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
      errorConfig?: ErrorSerializationConfig;
      truncate?: TruncateConfig;
    },
    currentPath: string[] = []
  ): any {
    if (currentDepth > maxDepth) return '[Max Depth Reached]';

    // Handle Error objects (before other checks since Error is an object)
    if (obj instanceof Error) {
      return this.serializeError(obj, filterOptions?.errorConfig, 0);
    }

    // Handle strings: base64 detection first, then length truncation
    if (typeof obj === 'string') {
      if (isBase64(obj)) {
        return this.formatBase64String(obj);
      }
      const stringLimit = filterOptions?.truncate?.string;
      if (stringLimit !== undefined && obj.length > stringLimit) {
        return `${obj.slice(0, stringLimit)}... [${obj.length} chars]`;
      }
      return obj;
    }

    if (obj instanceof File) {
      return {
        name: obj.name,
        size: obj.size,
        type: obj.type,
        lastModified: obj.lastModified,
      };
    }

    if (obj instanceof Blob) {
      return {
        size: obj.size,
        type: obj.type,
      };
    }

    if (Array.isArray(obj)) {
      const arrayLimit = filterOptions?.truncate?.array;
      const sourceItems = arrayLimit !== undefined && obj.length > arrayLimit
        ? obj.slice(0, arrayLimit)
        : obj;
      const remainder = obj.length - sourceItems.length;

      const result: any[] = sourceItems.map((item, index) =>
        this.serializeSpecialObjects(
          item,
          maxDepth,
          currentDepth + 1,
          filterOptions,
          [...currentPath, `[${index}]`]
        )
      );

      if (remainder > 0) {
        result.push(`... +${remainder} more`);
      }

      return result;
    }

    if (obj !== null && typeof obj === 'object') {
      const serialized: Record<string, any> = {};
      const fieldLimit = filterOptions?.truncate?.fields;

      // First pass: collect all includable entries (respects pick/omit)
      const includableEntries: Array<{ key: string; value: any; filtered: boolean }> = [];
      for (const key in obj) {
        if (Object.prototype.hasOwnProperty.call(obj, key)) {
          const value = obj[key];
          const { include, filtered } = this.shouldIncludeField(key, value, currentPath, filterOptions);
          if (include) {
            includableEntries.push({ key, value, filtered });
          }
        }
      }

      // Apply field limit after pick/omit filtering
      const visibleCount = fieldLimit !== undefined
        ? Math.min(fieldLimit, includableEntries.length)
        : includableEntries.length;
      const remainder = includableEntries.length - visibleCount;

      // Second pass: process visible entries
      for (let i = 0; i < visibleCount; i++) {
        const { key, value, filtered } = includableEntries[i];
        const newPath = [...currentPath, key];

        // Check global filterFields (always applied)
        let isGloballyFiltered = false;
        if (filterOptions?.filterFields && filterOptions.filterFields.length > 0) {
          isGloballyFiltered = this.shouldFilterField(key, value, currentPath, filterOptions.filterFields);
        }

        if (isGloballyFiltered) {
          const filteredValue = this.getFilteredValue(
            value,
            filterOptions?.globalFilterMode,
            filterOptions?.globalFilterReplacement
          );
          if (filteredValue !== undefined) {
            serialized[key] = filteredValue;
          }
        } else if (filtered) {
          const filteredValue = this.getFilteredValue(
            value,
            filterOptions?.filterMode,
            filterOptions?.filterReplacement
          );
          if (filteredValue !== undefined) {
            serialized[key] = filteredValue;
          }
        } else {
          serialized[key] = this.serializeSpecialObjects(
            value,
            maxDepth,
            currentDepth + 1,
            filterOptions,
            newPath
          );
        }
      }

      if (remainder > 0) {
        serialized['...'] = `+${remainder} more fields`;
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
            errorConfig: options?.errorConfig,
            truncate: options?.truncate,
          }
        );

        // For objects and arrays, format them on a new line
        // compareKeys: null preserves insertion order so truncation markers stay at the bottom
        const formatted = prettyFormat(serialized, {
          indent: 2,
          maxDepth: maxDepth,
          printFunctionName: false,
          printBasicPrototype: false,
          compareKeys: null,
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
