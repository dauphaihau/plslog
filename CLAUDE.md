# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

plslog is a browser-first logging library with structured logging, namespaces, and environment-aware behavior. The library provides hierarchical log levels, namespace filtering with pattern matching, automatic object serialization, and pretty console output in development.

## Workspace Structure

This is a **pnpm monorepo** with the following structure:

- `libs/plslog/` - Main logging library package
- `playground/react/` - React development playground for testing the library

## Common Commands

### Build & Development

```bash
# Install dependencies (from root)
pnpm install

# Build all packages
pnpm build

# Watch mode for development
pnpm dev

# Type checking
pnpm typecheck

# Linting
pnpm lint
pnpm lint --fix
```

### Testing

```bash
# Run all tests
pnpm test

# Watch mode for tests
pnpm test:watch

# Test UI (Vitest UI)
pnpm test:ui

# Coverage report
pnpm test:coverage
```

### Playground

```bash
# Run React playground for testing
pnpm playground:react
```

### Working with Individual Packages

```bash
# Run commands in specific package
pnpm --filter './libs/plslog' build
pnpm --filter './libs/plslog' test
pnpm --filter './playground/react' dev
```

## Architecture

### Core Components

The library follows a modular architecture with clear separation of concerns:

1. **Logger (`logger.ts`)** - Main entry point and orchestrator
   - Singleton global configuration via `plslog.configure()`
   - Factory function that returns `Logger` instances
   - Supports both object and string arguments: `plslog('namespace')` or `plslog({ namespace: 'app', level: 'debug' })`
   - Each logger instance maintains its own namespace, level, maxDepth, and dedup settings
   - Delegates to Formatter and Styler for processing
   - Manages deduplication buffer per instance with auto-flush timers

2. **Formatter (`formatter.ts`)** - Data serialization and formatting
   - Uses `pretty-format` library for object/array formatting
   - Special handling for Blob/File objects (extracts metadata)
   - Base64 string detection and truncation for readability
   - Recursive object traversal with max depth protection
   - Returns formatted strings ready for styling

3. **Styler (`styler.ts`)** - Visual presentation in browser console
   - Applies CSS color styling using console format strings (`%c`)
   - Color-codes log levels: debug (blue), info (green), warn (yellow), error (red)
   - Formats output as: `[namespace] LEVEL message`
   - Uses appropriate console methods (console.debug, console.info, etc.) for browser filtering

4. **NamespaceMatcher (`namespace-matcher.ts`)** - Namespace filtering logic
   - Pattern matching with wildcards (`*`) and exclusions (prefix with `-`)
   - Caches parsed patterns for performance
   - Supports comma-separated patterns: `'api,db'` or `'app:*,-app:db:*'`
   - Default behavior: if no namespaces configured, all are enabled

5. **DedupHasher (`dedup-hasher.ts`)** - Deduplication key generation
   - Generates hash keys from log level + message + arguments
   - Uses JSON.stringify with special handling for functions, symbols, and circular refs
   - Simple string concatenation for performance (no crypto hashing)
   - Fallback handling for serialization edge cases

### Log Level System

The library implements **two modes** for controlling log visibility:

1. **Hierarchical mode** (default): Uses `level` config with priorities (debug=0, info=1, warn=2, error=3, none=4)
2. **Explicit mode**: Uses `activeLevels` array to specify exactly which levels should log

Priority comparison is in `Logger.getLevelPriority()` and checked in `Logger.log()`.

### Global Configuration

Global config is stored as a module-level variable in `logger.ts`:
- `namespaces`: String pattern for namespace filtering
- `level`: Hierarchical log level
- `activeLevels`: Explicit array of active levels (overrides `level` if set)
- `maxDepth`: Maximum depth for object serialization
- `dedup`: Deduplication configuration object
  - `enabled`: Boolean to enable/disable dedup (default: false)
  - `flushInterval`: Milliseconds before flushing buffer (default: 100)

Instance-level options override global config.

### Deduplication System

The library includes a deduplication feature to prevent console spam from logs in loops:

**How it works:**
- Each Logger instance maintains its own dedup buffer (`Map<string, DedupEntry>`)
- Identical logs (same level + message + args) are buffered instead of immediately logged
- After `flushInterval` ms of inactivity, buffered logs flush with count and timestamp range
- Example output: `"Processing item (x1000, 10:23:45.123 → 10:23:46.234)"`

**Configuration levels:**
1. Global: `plslog.configure({ dedup: { enabled: true, flushInterval: 100 } })`
2. Instance: `plslog({ namespace: 'test', dedup: { enabled: true } })`
3. Method chaining: `logger.dedup(true).debug('message')`

**Key methods:**
- `dedup(enabled: boolean): this` - Toggle dedup and return `this` for chaining
- `flushDedup(): this` - Manually flush all buffered entries and return `this`

**Implementation details:**
- Dedup key = `level + message + JSON.stringify(args)` via `DedupHasher`
- Each buffered entry has its own `setTimeout` that resets on new identical logs
- Auto-flush uses `setTimeout` (works in both browser and Node.js test environments)
- Buffer is per-instance (not shared across logger instances)
- Deduplication happens AFTER namespace and level filtering

### Conditional Logging System

The library provides `when()` and `unless()` methods for conditional log execution based on runtime conditions:

**How it works:**
- Conditions are evaluated at log time (deferred evaluation)
- Multiple conditions can be chained together (AND logic)
- Supports both boolean values and predicate functions
- Predicates receive a context object with `namespace`, `level`, and custom properties
- Conditions are stored as temporary state and reset after each log

**Basic usage:**
```typescript
// Boolean conditions
logger.when(isDev).debug('Development only');
logger.unless(isProd).info('Not in production');

// Predicate functions with context
logger.when(ctx => ctx.namespace === 'auth').debug('Auth logs');
logger.when(ctx => ctx.level === 'debug').debug('Debug level only');

// Chaining (AND logic - all must be true)
logger
  .when(ctx => ctx.namespace === 'api')
  .when(isDev)
  .debug('API logs in dev');
```

**Custom context properties:**
```typescript
// Define custom context at logger creation
const logger = plslog({
  namespace: 'app',
  context: { env: 'dev', feature: 'enabled' }
});

// Access custom properties in predicates
logger.when(ctx => ctx.env === 'dev').debug('Dev environment');
logger.when(ctx => ctx.feature === 'enabled').info('Feature enabled');
```

**Using closures for external state:**
```typescript
// Capture external variables (env not in context)
const isDev = process.env.NODE_ENV === 'development';
logger.when(() => isDev).debug('Using closure');

// Combine closure with context
logger.when(ctx => ctx.namespace === 'api' && isDev).debug('API in dev');
```

**Key methods:**
- `when(condition: boolean | ((ctx: ConditionContext) => boolean)): this` - Log only if condition is true
- `unless(condition: boolean | ((ctx: ConditionContext) => boolean)): this` - Log only if condition is false (inverse of when)

**Implementation details:**
- Conditions evaluated BEFORE namespace and level filtering (earliest possible check)
- Conditions stored in `_tempConditions` array and reset after each log
- When conditions fail, both conditions AND filter options are reset (prevents state leaks)
- Custom context stored in `_context` and spread into predicate context
- AND logic implemented via `Array.every()` for multiple conditions
- `unless()` wraps condition to negate it before storing

**Integration with other features:**
```typescript
logger
  .when(isDev)
  .pick(['user'])
  .maxDepth(2)
  .debug('Conditional with filters', data);
```

**Context object structure:**
```typescript
interface ConditionContext {
  namespace: string;  // Current logger namespace
  level: LogLevel;    // Log level of current call (debug/info/warn/error)
  [key: string]: unknown;  // Custom properties from LoggerOptions.context
}
```

### Assert Method

The library provides an `assert()` method for assertion-based logging, similar to `console.assert()`:

**How it works:**
- Logs an error message only when the condition is false
- Returns `this` for method chaining
- Integrates with all plslog features (namespace filtering, field filtering, conditional logging, etc.)
- Uses error-level logging for failed assertions

**Basic usage:**
```typescript
logger.assert(user !== null, 'User should not be null', user);
logger.assert(count > 0, 'Count must be positive', { count });
logger.assert(Array.isArray(data), 'Data must be an array', data);
```

**Integration with other features:**
```typescript
// With field filtering
logger
  .omit(['password'])
  .assert(user !== null, 'User required', user);

// With conditional logging
logger
  .when(isDev)
  .assert(config.valid(), 'Invalid config in dev', config);

// Method chaining
logger
  .assert(x > 0, 'x must be positive')
  .assert(y > 0, 'y must be positive')
  .debug('Both assertions passed');
```

**Implementation details:**
- Method signature: `assert(condition: unknown, message: string, ...args: unknown[]): this`
- Accepts any value for condition and uses JavaScript truthiness evaluation
- Falsy values: `false`, `0`, `''`, `null`, `undefined`, `NaN`
- Internally calls `this.log('error', message, ...args)` when condition is falsy
- Returns `this` for chaining even when condition is truthy (no-op case)
- Respects namespace filtering, level filtering, and all other logger features

**Use cases:**
- Validating function preconditions: `logger.assert(input !== undefined, 'Missing input')`
- Checking invariants: `logger.assert(state === 'ready', 'Invalid state', { state })`
- Development-time assertions: `logger.when(isDev).assert(data.length > 0, 'Empty data')`
- API response validation: `logger.assert(response.ok, 'API error', response)`

### Build Configuration

- **tsup** for bundling (CommonJS + ESM outputs)
- **TypeScript** with strict mode, ES2020 target
- **Vitest** for testing with coverage via v8
- **ESLint** using custom config `@dauphaihau/eslint-config`
- Outputs to `dist/` with both CJS and ESM formats, type definitions, and sourcemaps

## Key Design Patterns

### Factory Pattern
The main export is a factory function (`plslog()`) that creates Logger instances, not a class. This provides a clean API and allows the `configure` method to be attached to the factory.

### Singleton Configuration
Global configuration is stored at module level and shared across all logger instances, but can be overridden per-instance.

### Strategy Pattern
Formatting and styling are separated into dedicated classes, making it easy to extend or replace formatting logic.

### Caching
NamespaceMatcher caches parsed patterns to avoid re-parsing on every log call.

## Testing Strategy

Tests are located in `libs/plslog/src/tests/`:
- `logger.test.ts` - Core logger functionality
- `namespace.test.ts` - Namespace matching patterns
- `active-levels.test.ts` - Active levels mode
- `dedup.test.ts` - Deduplication functionality
- `conditional-logging.test.ts` - Conditional logging with when/unless
- `field-filtering.test.ts` - Field filtering (pick/omit)
- `error-serialization.test.ts` - Error serialization

**Testing conditional logging features:**
- Test both boolean conditions and predicate functions
- Test `when()` and `unless()` behavior independently
- Test chaining of multiple conditions (AND logic)
- Test context object contains namespace, level, and custom properties
- Test state reset after each log (no condition leaks)
- Test integration with other features (pick, omit, filterMode, maxDepth)
- Test that conditions are evaluated before namespace/level filtering
- Test closures capturing external state

**Testing dedup features:**
- Use `vi.useFakeTimers()` to control `setTimeout` behavior
- Use `vi.advanceTimersByTime(ms)` to trigger auto-flushes
- Always reset dedup config in `beforeEach`: `plslog.configure({ dedup: { enabled: false } })`
- Test both enabled and disabled states
- Test timeout reset behavior (new identical log resets the flush timer)
- Test manual flush with `flushDedup()`

Use Vitest's spy utilities to mock console methods when testing output.

## Notes for Development

- The library is designed for browser environments (uses browser console APIs)
- Type definitions are exported from `types.ts` and re-exported through `index.ts`
- Constants (colors, defaults) are centralized in `constants.ts`
- When adding new features, ensure both hierarchical and explicit level modes work correctly
- Remember to update both CJS and ESM exports when modifying the public API
