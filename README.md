# plslog

A powerful, browser-first logging library with structured logging, namespaces, and environment-aware behavior.

## Features

- **Log levels** — Hierarchical levels (debug, info, warn, error) with configurable visibility.
- **Namespaces** — Scoped loggers with pattern matching and filtering.
- **Structured logging** — JSON-first with pretty-format for objects and arrays.
- **Deep nested objects** — Configurable `maxDepth` for safe, readable traversal of nested data.
- **Pick / omit fields** — Whitelist or blacklist fields (dot notation, wildcards); redact, hide, or show type/length.
- **Dedup & once** — Collapse repeated identical logs; `once()` for one-time messages, `flushDedup()` to flush buffer.
- **Conditional logging** — `when()` / `unless()` with booleans or predicates for conditional log execution.
- **Assert** — `assert(condition, message, ...args)` — log error only when condition is falsy.
- **Pretty console** — Styled, readable output in development.
- **Environment-aware** — Adjust behavior by environment (e.g. NODE_ENV).

## Guide

### 🔢 Log Levels (with hierarchy)

plslog supports a hierarchical log level system with five levels, each with a priority:

- **`debug`** (priority: 0) - Detailed diagnostic information
- **`info`** (priority: 1) - General informational messages
- **`warn`** (priority: 2) - Warning messages for potentially harmful situations
- **`error`** (priority: 3) - Error messages for error events
- **`none`** (priority: 4) - Disables all logging

When a log level is set, only messages at that level or higher priority will be logged. For example, setting the level to `warn` will show `warn` and `error` messages, but hide `debug` and `info` messages.

**Example:**

```typescript
import plslog from 'plslog';

// Set global log level
plslog.configure({ level: 'warn' });

const logger = plslog('app');
logger.debug('This will not be logged'); // Hidden (priority 0 < 2)
logger.info('This will not be logged');  // Hidden (priority 1 < 2)
logger.warn('This will be logged');      // Shown (priority 2 >= 2)
logger.error('This will be logged');     // Shown (priority 3 >= 2)
```

**Alternative: Active Levels**

You can also explicitly specify which levels should be active using `activeLevels`:

```typescript
// Only allow warn and error in production
plslog.configure({
  activeLevels: ['warn', 'error']
});
```

### 🏷️ Namespaces / Scopes

Organize your logs with namespaces to filter and control visibility. Namespaces support pattern matching with wildcards and exclusion patterns.

**Basic Usage:**

```typescript
const apiLogger = plslog('api');
const dbLogger = plslog('db');
const authLogger = plslog('auth');

apiLogger.info('API request received');
dbLogger.debug('Query executed');
authLogger.warn('Invalid token');
```

**Namespace Filtering:**

Control which namespaces are visible using global configuration:

```typescript
// Show only specific namespaces
plslog.configure({ namespaces: 'api,db' });

// Use wildcards
plslog.configure({ namespaces: 'app:*' }); // Matches app:api, app:db, etc.

// Exclude specific namespaces (prefix with -)
plslog.configure({ namespaces: '*,-app:db:*' }); // All except app:db:*

// Show all namespaces
plslog.configure({ namespaces: '*' });
```

**Pattern Matching:**

- `*` - Matches all namespaces
- `app:*` - Matches all namespaces starting with `app:`
- `app:api,app:db` - Matches specific namespaces (comma-separated)
- `-app:db:*` - Excludes namespaces matching the pattern

### 📊 Structured Logging (JSON-first)

plslog is designed with structured logging in mind. Objects and arrays are automatically serialized and formatted for easy inspection.

**Automatic Object Serialization:**

```typescript
const logger = plslog('api');

// Objects are automatically formatted
logger.info('User data', {
  id: 123,
  name: 'John',
  email: 'john@example.com'
});

// Arrays are formatted too
logger.debug('Items', [1, 2, 3, { nested: 'value' }]);

// Nested objects are handled
logger.info('Complex data', {
  user: {
    profile: {
      settings: { theme: 'dark' }
    }
  }
});
```

**Special Object Handling:**

- **Blob/File objects**: Automatically serialized with size, type, and metadata
- **Base64 strings**: Formatted with preview and length information
- **Deep nesting**: Configurable `maxDepth` prevents infinite recursion

**Max Depth Control:**

```typescript
// Set global max depth
plslog.configure({ maxDepth: 5 });

// Or per logger instance
const logger = plslog({ namespace: 'app', maxDepth: 10 });
logger.maxDepth(3).debug('Deep object', veryDeepObject);
```

### 🎨 Pretty Console Output (Dev Mode)

In development, plslog provides beautifully formatted console output with:

- **Color-coded log levels**: Each level has a distinct color
  - `debug`: Blue (#3E69B5)
  - `info`: Green (#59c260)
  - `warn`: Yellow (#d2b37e)
  - `error`: Red (#b64938)

- **Structured formatting**: Objects and arrays are pretty-printed with proper indentation
- **Namespace badges**: Clear namespace identification in logs
- **Browser console integration**: Uses appropriate console methods (`console.debug`, `console.info`, `console.warn`, `console.error`) for proper filtering

**Example Output:**

```
[app] DEBUG
User data {
  id: 123,
  name: "John",
  email: "john@example.com"
}
```

### 🌍 Environment-Aware Behavior

Configure different logging behavior for development and production environments.

**Example Configuration:**

```typescript
import plslog from 'plslog';

const isProduction = import.meta.env.PROD; // or process.env.NODE_ENV === 'production'

// Production: Only show warnings and errors
// Development: Show all levels
const LOG_LEVELS_PROD = ['warn', 'error'];
const LOG_LEVELS_DEV = ['debug', 'info', 'warn', 'error'];

plslog.configure({
  activeLevels: isProduction ? LOG_LEVELS_PROD : LOG_LEVELS_DEV,
  namespaces: import.meta.env.VITE_LOG_NAMESPACES, // Control via env vars
  maxDepth: isProduction ? 3 : 10, // Less depth in production
});
```

**Environment Variables:**

You can control logging via environment variables:

```bash
# .env.development
VITE_LOG_NAMESPACES=*

# .env.production
VITE_LOG_NAMESPACES=app:api,app:db
```

## Installation

```bash
npm install plslog
# or
pnpm add plslog
# or
yarn add plslog
```

## Quick Start

```typescript
import plslog from 'plslog';

// Configure globally
plslog.configure({
  level: 'debug',
  namespaces: '*',
});

// Create a logger with a namespace
const logger = plslog('my-app');

// Start logging
logger.debug('Debug message');
logger.info('Info message', { data: 'value' });
logger.warn('Warning message');
logger.error('Error message', new Error('Something went wrong'));
```

## API Reference

### `plslog(options?: LoggerOptions | string): Logger`

Creates a new logger instance.

**Parameters:**
- `options` (optional): Either a string (namespace) or `LoggerOptions` object:
  - `namespace?: string` - Namespace for this logger (default: `'app'`)
  - `level?: LogLevel` - Log level for this logger instance
  - `maxDepth?: number` - Maximum depth for object serialization

**Returns:** `Logger` instance

### `plslog.configure(options: GlobalConfig): void`

Configures global logging behavior.

**Parameters:**
- `options`: Global configuration object:
  - `namespaces?: string` - Namespace filter pattern (comma-separated, supports wildcards)
  - `level?: LogLevel` - Global log level (hierarchical filtering)
  - `activeLevels?: LogLevel[]` - Explicit list of active log levels
  - `maxDepth?: number` - Global maximum depth for object serialization

### `Logger` Methods

- `debug(message: string, ...args: unknown[]): Logger` - Log debug message
- `info(message: string, ...args: unknown[]): Logger` - Log info message
- `warn(message: string, ...args: unknown[]): Logger` - Log warning message
- `error(message: string, ...args: unknown[]): Logger` - Log error message
- `setLevel(level: LogLevel): void` - Set log level for this instance
- `maxDepth(maxDepth: number): Logger` - Set max depth for this instance (chainable)

## License

MIT
