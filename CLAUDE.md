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
