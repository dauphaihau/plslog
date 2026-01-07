import plslog, { LogLevel } from 'plslog'

const isProduction = import.meta.env.PROD

const LOG_LEVELS_PROD = ['warn', 'error'];
const LOG_LEVELS_DEV = ['debug', 'info', 'warn', 'error'];

const activeLevels = isProduction ? LOG_LEVELS_PROD : LOG_LEVELS_DEV;

// Global configuration
plslog.configure({
  activeLevels: activeLevels as LogLevel[],
  namespaces: import.meta.env.VITE_LOG_NAMESPACES,
  // level: 'debug',
  // maxDepth: 10,
  dedup: {
    enabled: true,
    flushInterval: 100
  },

  // Global field filtering for security (always applied)
  filterFields: ['password', 'token', 'apiKey', /.*secret.*/i],
  filterMode: 'redact',
  filterReplacement: '***REDACTED***',

  // Error serialization configuration
  errorSerialization: {
    includeStack: !isProduction,                    // Include stack traces (true in dev, false in prod recommended)
    stackFrameLimit: isProduction ? 5 : undefined, // Limit stack frames in production
    includeCause: true,                             // Include error cause chain
    maxCauseDepth: isProduction ? 3 : 10,          // Prevent infinite cause chains
    sanitizeStack: isProduction,                    // Sanitize sensitive data from stack traces in production
    // sanitizePatterns: [/customSecret=\w+/gi],   // Optional: Add custom sanitization patterns
  }
})

export default plslog