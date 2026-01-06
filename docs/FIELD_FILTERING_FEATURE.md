# Field Filtering Feature

## Overview

The field filtering feature allows you to selectively show or hide fields in logged objects, both globally and per-log. This is essential for:

- **Security**: Hide sensitive data like passwords, tokens, API keys
- **Privacy**: Redact PII (emails, SSNs, phone numbers)
- **Readability**: Remove noisy fields (metadata, timestamps, internal fields)
- **Performance**: Skip large fields (base64 images, binary data)

## Features

### ✅ Global Field Filtering

Configure fields to filter across all logs (for security/compliance):

```typescript
plslog.configure({
  filterFields: ['password', 'token', 'apiKey', /.*secret.*/i],
  filterMode: 'redact',
  filterReplacement: '***REDACTED***'
});
```

### ✅ Per-Log Filtering

Filter fields contextually for specific logs:

```typescript
// Pick only specific fields (whitelist)
logger.pick(['id', 'name', 'email']).info('User', userData);

// Omit specific fields (blacklist)
logger.omit(['password', 'ssn']).info('Login', loginData);

// Combine with filter modes
logger.omit(['metadata']).filterMode('hide').info('Data', data);
```

### ✅ Filter Modes

- **`redact`**: Replace with custom string (default: `'***REDACTED***'`)
- **`hide`**: Remove field completely
- **`type`**: Show type info like `[string]`, `[Array(3)]`
- **`length`**: Show length info like `[8 chars]`, `[3 items]`

### ✅ Advanced Filtering

**String Matching:**
```typescript
filterFields: ['password', 'token', 'apiKey']
```

**Regex Patterns:**
```typescript
filterFields: [/.*secret.*/i, /.*token$/i, /^_/]
```

**Function Predicates:**
```typescript
filterFields: [
  (key, value, path) => !key.startsWith('_'),
  (key, value) => !(typeof value === 'string' && value.length > 1000)
]
```

### ✅ Nested Field Support

**Dot Notation:**
```typescript
logger.pick(['user.name', 'user.email']).info('Data', data);
```

**Wildcards:**
```typescript
logger.pick(['user.*']).info('Data', data);
// Shows all fields under 'user'
```

### ✅ Array Support

Filtering works seamlessly with arrays:

```typescript
const users = [
  { id: 1, name: 'Alice', password: 'secret1' },
  { id: 2, name: 'Bob', password: 'secret2' }
];

logger.pick(['name']).info('Users', users);
// Shows only name field for each user
```

## API Reference

### Global Configuration

```typescript
plslog.configure({
  filterFields?: FilterFieldConfig[];
  filterMode?: FilterMode;
  filterReplacement?: string;
});
```

### Logger Methods

```typescript
// Chainable methods
logger.pick(fields: string[]): Logger
logger.omit(fields: FilterFieldConfig[]): Logger
logger.filterMode(mode: FilterMode, replacement?: string): Logger

// Can be chained with existing methods
logger
  .maxDepth(3)
  .pick(['id', 'name'])
  .info('User', user);
```

### Types

```typescript
type FilterMode = 'redact' | 'hide' | 'type' | 'length';

type FilterFieldConfig =
  | string                    // Exact match
  | RegExp                    // Pattern match
  | FilterFieldPredicate;     // Custom function

type FilterFieldPredicate = (
  key: string,
  value: any,
  path: string[]
) => boolean;  // Return false to filter the field
```

## Usage Examples

### Example 1: Security (Global + Per-Log)

```typescript
// Global: Always hide sensitive fields
plslog.configure({
  filterFields: ['password', 'token', 'ssn', /.*secret.*/i],
  filterMode: 'redact'
});

const logger = plslog('api');

// Per-log: Hide noisy metadata
logger
  .omit(['__v', '_id', 'createdAt'])
  .filterMode('hide')
  .info('User document', userDoc);

// Output shows:
// - password, token: ***REDACTED*** (global filter)
// - __v, _id, createdAt: removed (per-log filter)
```

### Example 2: API Response Logging

```typescript
const response = await fetch('/api/user/123');
const data = await response.json();

// Only log relevant fields
logger
  .pick(['id', 'name', 'email', 'status'])
  .info('User fetched', data);
```

### Example 3: Database Documents

```typescript
// Hide MongoDB metadata
logger
  .omit(['__v', '_id', 'createdAt', 'updatedAt'])
  .filterMode('hide')
  .debug('User document', userDoc);
```

### Example 4: Different Environments

```typescript
const isDev = import.meta.env.DEV;

plslog.configure({
  filterFields: isDev
    ? [] // Show everything in development
    : ['password', 'token', 'ssn', 'apiKey'], // Filter in production
  filterMode: isDev ? 'type' : 'redact'
});
```

### Example 5: Nested Object Filtering

```typescript
const checkoutData = {
  user: {
    id: 123,
    name: 'John',
    email: 'john@example.com'
  },
  order: {
    id: 456,
    total: 100,
    items: [...]
  },
  payment: {
    method: 'credit_card',
    cardNumber: '4111-1111-1111-1111',
    cvv: '123'
  }
};

// Pick specific nested fields
logger
  .pick(['user.name', 'user.email', 'order.id', 'order.total'])
  .info('Checkout', checkoutData);

// Or pick all fields under a path
logger
  .pick(['user.*', 'order.id'])
  .info('Checkout', checkoutData);
```

### Example 6: Conditional Filtering

```typescript
function logUserData(user, includeEmail = false) {
  const logChain = logger.omit(['password', 'ssn']);

  if (!includeEmail) {
    logChain.omit(['email']);
  }

  logChain.info('User data', user);
}
```

## Testing

The feature includes comprehensive tests covering:

- ✅ Global field filtering (25 test cases)
- ✅ Per-log pick/omit
- ✅ Filter modes (redact, hide, type, length)
- ✅ Regex patterns
- ✅ Function predicates
- ✅ Nested objects
- ✅ Arrays
- ✅ Combination of global + per-log filters
- ✅ Chainable methods

Run tests:
```bash
pnpm test field-filtering
```

## Implementation Details

### Architecture

1. **Types** (`types.ts`): New types for filter configuration
2. **Formatter** (`formatter.ts`): Core filtering logic
   - `shouldFilterField()`: Check if field matches filter rules
   - `shouldIncludeField()`: Handle pick/omit logic
   - `getFilteredValue()`: Apply filter mode
3. **Logger** (`logger.ts`): Chainable API methods
   - `pick()`, `omit()`, `filterMode()`
   - Temporary filter options that reset after each log

### Key Design Decisions

1. **Global vs Per-Log**: Global filters always apply (security), per-log filters are contextual (readability)
2. **Separate Filter Modes**: Global and per-log filters can have different modes
3. **Path Tracking**: Full path tracking for nested field matching
4. **Array Handling**: Array indices are filtered out when matching field names
5. **Reset After Log**: Per-log options automatically reset to avoid side effects

## Browser Compatibility

Works in all modern browsers that support:
- ES2020
- Console API
- RegExp

## Performance

- Filter patterns are evaluated once per field
- No regex compilation on every log
- Minimal overhead for logs without filtering

## Playground Demo

The React playground includes a demo button "Test Field Filtering" that demonstrates:
- Pick specific fields
- Omit sensitive fields
- Hide mode
- Nested field picking
- Array filtering

Run playground:
```bash
pnpm playground:react
```

Open http://localhost:3001 and click "Test Field Filtering" to see it in action!

## Future Enhancements

Potential additions:
- Field transformation (e.g., mask email: `j***@example.com`)
- Allowlist/blocklist presets (e.g., `filterFields: plslog.presets.PII`)
- Performance optimization for large objects
- Custom serializers per field type

