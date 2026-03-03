import { useState, useEffect, useRef, useCallback } from 'react'
import logger from './libs/logger'
import './App.css'
import ExampleWorker from './workers/example.worker?worker'

// Using string shorthand (new)
const log = logger('component')

// Using object syntax (still supported)
const logService = logger({
  namespace: 'service:api',
})

const logComponentApp = logger('component:App')

log.debug('Hello from component!')

logComponentApp.debug('Hello from component:App!')

logService.debug('Hello from service!')
logService.error('Error from service!')
logService.warn('Warn from service!')
logService.info('Info from service!')
logService.debug('Debug from service!')
// logService.debug('Deep Nested Object', deepNestedObject)


type TransportCapture = { namespace: string; level: string; message: string; timestamp: number }

function App() {
  const [count, setCount] = useState(0)
  const [workerStatus, setWorkerStatus] = useState<'idle' | 'ready' | 'processing'>('idle')
  const workerRef = useRef<Worker | null>(null)
  const [transportEntries, setTransportEntries] = useState<TransportCapture[]>([])

  // Stable write function used across transport configurations
  const captureEntry = useCallback((entry: { namespace: string; level: string; message: string; timestamp: number; args: unknown[] }) => {
    ;(window as any).__logs ??= []
    ;(window as any).__logs.push(entry)
    setTransportEntries(prev => [...prev.slice(-30), {
      namespace: entry.namespace,
      level: entry.level,
      message: entry.message,
      timestamp: entry.timestamp,
    }])
  }, [])

  // Register capture transport on mount — all logs forwarded to the live viewer
  useEffect(() => {
    ;(window as any).__logs = []
    logger.configure({ transports: [{ write: captureEntry }] })
    return () => { logger.configure({ transports: [] }) }
  }, [captureEntry])

  const handleLog = () => {
    log.debug('Hello from plslog!')
  }

  const handleOnceDemo = () => {
    // Demo: Log in a loop to show lication
    const logger = logComponentApp.once()
    for (let i = 0; i < 100; i++) {
      logger.info('Processing item in loop')
    }
    logger.info('Loop completed!')
  }

  const handleNoOnceDemo = () => {
    // Demo: Same loop but without once (will spam console)
    const logger = logComponentApp.once(false)
    for (let i = 0; i < 10; i++) {
      logger.warn('No once - item ' + i)
    }
  }

  const handleFieldFilteringDemo = () => {
    // Demo: Field filtering feature
    const userData = {
      id: 12345,
      name: 'John Doe',
      email: 'john@example.com',
      password: 'super-secret-password',
      ssn: '123-45-6789',
      creditCard: '4111-1111-1111-1111',
      role: 'admin',
      metadata: {
        createdAt: '2024-01-01',
        updatedAt: '2024-01-07',
        __v: 3,
        _internal: 'hidden-data'
      }
    }

    // Test 1: Pick only specific fields
    logComponentApp
      .pick(['id', 'name', 'email', 'role'])
      .info('User data (picked fields)', userData)

    // Test 2: Omit sensitive fields (hide mode)
    logComponentApp
      .omit(['password', 'ssn', 'creditCard'])
      .filterMode('hide')
      .info('User data (omitted sensitive)', userData)

    // Test 3: Omit with hide mode
    logComponentApp
      .omit(['metadata', /^_/])
      .filterMode('hide')
      .info('User data (hidden fields)', userData)

    // Test 4: Nested field picking
    logComponentApp
      .pick(['metadata.createdAt', 'metadata.updatedAt'])
      .info('User metadata only', userData)

    // Test 5: Array filtering
    const users = [
      { id: 1, name: 'Alice', password: 'secret1', email: 'alice@example.com' },
      { id: 2, name: 'Bob', password: 'secret2', email: 'bob@example.com' }
    ]

    logComponentApp
      .pick(['name', 'email'])
      .info('Users list (no passwords)', users)
  }

  const handleConditionalLoggingDemo = () => {
    console.log('\n🔵 CONDITIONAL LOGGING DEMO\n')

    // Test 1: Boolean conditions
    const isDev = true
    const isProd = false

    logger({ namespace: 'test' })
      .when(isDev)
      .debug('1. Logs only in dev mode')

    logger({ namespace: 'test' })
      .unless(isProd)
      .info('2. Logs when NOT in production')

    // Test 3: Predicate with context (namespace)
    const authLogger = logger({ namespace: 'auth' })
    authLogger
      .when(ctx => ctx.namespace === 'auth')
      .debug('3. Auth namespace logging')

    // Test 4: Predicate with context (level)
    authLogger
      .when(ctx => ctx.level === 'debug')
      .debug('4. Debug level only')

    authLogger
      .when(ctx => ctx.level === 'debug')
      .info('5. This should NOT log (level is info, not debug)')

    // Test 5: Custom context properties
    const apiLogger = logger({
      namespace: 'api',
      context: { env: 'development', feature: 'v2' }
    })

    apiLogger
      .when(ctx => ctx.env === 'development')
      .debug('6. Development environment')

    apiLogger
      .when(ctx => ctx.feature === 'v2')
      .info('7. Feature v2 enabled')

    // Test 6: Chaining multiple conditions (AND logic)
    apiLogger
      .when(ctx => ctx.env === 'development')
      .when(ctx => ctx.feature === 'v2')
      .warn('8. Both conditions met (dev + v2)')

    apiLogger
      .when(ctx => ctx.env === 'development')
      .when(ctx => ctx.feature === 'v1')
      .error('9. This should NOT log (feature is v2, not v1)')

    // Test 7: Combining when and unless
    apiLogger
      .when(isDev)
      .unless(isProd)
      .debug('10. Dev mode AND not prod')

    // Test 8: Using closures
    const config = { debug: true, verbose: false }
    apiLogger
      .when(() => config.debug)
      .unless(() => config.verbose)
      .info('11. Using closures to check config')

    // Test 9: Integration with field filtering
    const userData = {
      name: 'John',
      email: 'john@example.com',
      password: 'secret123'
    }

    apiLogger
      .when(isDev)
      .pick(['name', 'email'])
      .debug('12. Conditional + field filtering', userData)

    // Test 10: Complex condition
    apiLogger
      .when(ctx =>
        ctx.namespace === 'api' &&
        ctx.env === 'development' &&
        ctx.feature === 'v2'
      )
      .info('13. Complex multi-property condition')

    console.log('\n✅ Conditional logging demo complete!\n')
  }

  const handleTruncateDemo = () => {
    console.log('\n✂️ TRUNCATE DEMO\n')

    const log = logger({ namespace: 'truncate' })

    const user = {
      id: 1,
      name: 'hau',
      email: 'hau@example.com',
      role: 'admin',
      avatar: 'https://cdn.example.com/avatars/hau.png',
      locale: 'en',
      createdAt: '2024-01-01',
      updatedAt: '2026-03-03',
      preferences: { theme: 'dark', notifications: true },
      lastLogin: '2026-03-02',
      plan: 'pro',
      verified: true,
      twoFactor: false,
      timezone: 'UTC+7',
      bio: 'A full-stack developer who loves building tools and open-source projects',
      githubId: 'dauphaihau',
      twitterId: null,
      website: 'https://dauphaihau.dev',
      loginCount: 142,
      failedAttempts: 0,
    }

    // 1. Number shorthand — most common case
    console.log('--- 1. truncate(5) — number shorthand for fields ---')
    log.truncate(5).debug('User (first 5 fields)', user)

    // 2. String truncation
    console.log('\n--- 2. truncate({ string: 40 }) ---')
    log.truncate({ string: 40 }).debug('User bio', {
      title: 'Getting Started with plslog',
      content: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
      author: 'hau',
    })

    // 3. Array truncation
    console.log('\n--- 3. truncate({ array: 3 }) ---')
    log.truncate({ array: 3 }).debug('Response', {
      status: 200,
      items: ['apple', 'banana', 'cherry', 'date', 'elderberry', 'fig', 'grape'],
      total: 7,
    })

    // 4. All three dimensions combined
    console.log('\n--- 4. truncate({ fields: 3, string: 30, array: 2 }) ---')
    log.truncate({ fields: 3, string: 30, array: 2 }).debug('User', {
      id: 1,
      name: 'hau',
      bio: 'A full-stack developer who loves building tools and open source projects',
      tags: ['typescript', 'react', 'node', 'go', 'rust'],
      email: 'hau@example.com',
      role: 'admin',
    })

    // 5. Nested objects — truncation applies at every depth
    console.log('\n--- 5. Nested truncation (fields: 2, array: 2) ---')
    log.truncate({ fields: 2, array: 2 }).debug('Order', {
      id: 'ord_991',
      user: { id: 1, name: 'hau', email: 'hau@x.com', role: 'admin' },
      items: [
        { sku: 'A1', qty: 2, price: 9.99, discount: 0 },
        { sku: 'B3', qty: 1, price: 24.99, discount: 5 },
        { sku: 'C7', qty: 3, price: 4.99, discount: 0 },
      ],
      total: 54.96,
      currency: 'USD',
    })

    // 6. Compose with pick — pick runs first, then truncate
    console.log('\n--- 6. pick + truncate ---')
    log
      .pick(['id', 'name', 'email', 'role', 'plan', 'verified'])
      .truncate({ fields: 3 })
      .debug('User (pick 6 → truncate to 3)', user)

    // 7. Compose with omit — omit counts toward visibility
    console.log('\n--- 7. omit + truncate ---')
    log
      .omit(['password', 'twoFactor', 'failedAttempts'])
      .truncate({ fields: 5 })
      .debug('User (omit sensitive, show 5)', user)

    // 8. Global config — applied to every log
    console.log('\n--- 8. Global config truncate ---')
    logger.configure({
      transports: [{ write: captureEntry }],
      truncate: { fields: 4, string: 60 },
    })
    log.debug('User (global truncate active)', user)

    // 9. Per-log overrides global
    console.log('\n--- 9. Per-log overrides global (truncate(10)) ---')
    log.truncate(10).debug('User (override global → show 10 fields)', user)

    // Restore global config
    logger.configure({ truncate: undefined, transports: [{ write: captureEntry }] })

    // 10. Instance-level default
    console.log('\n--- 10. Instance-level truncate default ---')
    const compactLog = logger({ namespace: 'compact', truncate: { fields: 3, array: 2 } })
    compactLog.debug('Always compact', user)
    compactLog.debug('Also compact', {
      tags: ['ts', 'react', 'node', 'go', 'rust'],
      meta: { v: 1, env: 'prod', region: 'us-east-1' },
      extra: 'will be hidden',
    })

    console.log('\n✅ Truncate demo complete! Check the console.\n')
  }

  const handleAssertDemo = () => {
    console.log('\n⚠️ ASSERT METHOD DEMO\n')

    const testLogger = logger({ namespace: 'test' })

    // Test 1: Basic assertions (condition false - should log)
    testLogger.assert(false, '1. Basic assertion failed')
    testLogger.assert(0, '2. Falsy value (0)')
    testLogger.assert('', '3. Falsy value (empty string)')
    testLogger.assert(null, '4. Falsy value (null)')
    testLogger.assert(undefined, '5. Falsy value (undefined)')

    // Test 2: Passing assertions (condition true - should NOT log)
    testLogger.assert(true, '6. This should NOT log')
    testLogger.assert(1, '7. This should NOT log (truthy)')
    testLogger.assert('string', '8. This should NOT log (string)')

    // Test 3: Assertions with data
    const user = { id: 123, name: 'John', email: 'john@example.com', password: 'secret' }
    testLogger.assert(user.id > 0, '9. User ID valid', user)
    testLogger.assert(false, '10. User validation failed', user)

    // Test 4: Array assertions
    const emptyArray: any[] = []
    const fullArray = [1, 2, 3]
    testLogger.assert(emptyArray.length > 0, '11. Array should not be empty', emptyArray)
    testLogger.assert(fullArray.length > 0, '12. Array has items (should NOT log)', fullArray)

    // Test 5: Integration with field filtering
    testLogger
      .omit(['password'])
      .assert(false, '13. User data without password', user)

    // Test 6: Integration with conditional logging
    const isDev = true
    testLogger
      .when(isDev)
      .assert(false, '14. Dev mode assertion')

    testLogger
      .when(false)
      .assert(false, '15. This should NOT log (condition prevents it)')

    // Test 7: Method chaining
    testLogger
      .assert(true, 'Should NOT log')
      .assert(false, '16. Chained assertion failed')
      .debug('17. Debug after assertions')

    // Test 8: Realistic use cases
    const apiResponse = { ok: false, status: 500, data: null }
    testLogger.assert(apiResponse.ok, '18. API response not OK', apiResponse)

    const config = { apiKey: 'abc123', baseUrl: '', timeout: 5000 }
    testLogger.assert(config.baseUrl.length > 0, '19. Config validation: baseUrl required', config)

    const count = -5
    testLogger.assert(count > 0, '20. Count must be positive', { count })

    // Test 9: Complex conditions
    const state = 'loading' as 'loading' | 'ready' | 'idle'
    testLogger.assert(
      (state === 'ready' || state === 'idle') as boolean,
      '21. Invalid state',
      { state, expected: ['ready', 'idle'] }
    )

    console.log('\n✅ Assert demo complete!\n')
  }

  const handleErrorSerializationDemo = () => {
    console.log('\n🔴 ERROR SERIALIZATION DEMO\n')

    // Test 1: Basic Error
    const basicError = new Error('Basic error message')
    logComponentApp.error('1. Basic Error', basicError)

    // Test 2: Error with Cause Chain
    const rootCause = new Error('Database connection lost')
    const queryCause = new Error('Query execution failed') as any
    queryCause.cause = rootCause
    const mainError = new Error('User fetch failed') as any
    mainError.cause = queryCause
    logComponentApp.error('2. Error with Cause Chain', mainError)

    // Test 3: Custom Error Properties (API Error)
    const apiError = new Error('API Request Failed') as any
    apiError.statusCode = 500
    apiError.endpoint = '/api/users/123'
    apiError.method = 'GET'
    apiError.timestamp = new Date().toISOString()
    apiError.retries = 3
    logComponentApp.error('3. API Error with Custom Props', apiError)

    // Test 4: Different Error Types
    const typeError = new TypeError('Invalid type for user.id')
    const rangeError = new RangeError('Array index out of bounds')
    const syntaxError = new SyntaxError('Unexpected token in JSON')
    logComponentApp.error('4. TypeError', typeError)
    logComponentApp.error('4. RangeError', rangeError)
    logComponentApp.error('4. SyntaxError', syntaxError)

    // Test 5: AggregateError (Multiple Errors)
    const error1 = new Error('Validation failed: email')
    const error2 = new Error('Validation failed: password')
    const error3 = new Error('Validation failed: age')
    // Check if AggregateError is available (ES2021+)
    if (typeof (globalThis as any).AggregateError !== 'undefined') {
      const aggregateError = new (globalThis as any).AggregateError(
        [error1, error2, error3],
        'Multiple validation errors occurred'
      )
      logComponentApp.error('5. AggregateError', aggregateError)
    } else {
      // Fallback: create error with errors property
      const aggregateError = new Error('Multiple validation errors occurred') as any
      aggregateError.name = 'AggregateError'
      aggregateError.errors = [error1, error2, error3]
      logComponentApp.error('5. AggregateError (fallback)', aggregateError)
    }

    // Test 6: Error in Object
    const responseData = {
      success: false,
      status: 'error',
      error: new Error('Server error occurred'),
      metadata: {
        timestamp: Date.now(),
        requestId: 'req-123-abc',
        innerError: new Error('Internal service unavailable')
      }
    }
    logComponentApp.error('6. Error in Object', responseData)

    // Test 7: Array of Errors
    const errors = [
      new Error('First error'),
      new Error('Second error'),
      new Error('Third error')
    ]
    logComponentApp.error('7. Array of Errors', errors)

    // Test 8: Mixed Array with Errors
    const mixedData = [
      'string value',
      42,
      new Error('Error in array'),
      { status: 'failed', error: new Error('Nested error') },
      null
    ]
    logComponentApp.error('8. Mixed Array with Errors', mixedData)

    // Test 9: Error without message
    const emptyError = new Error()
    logComponentApp.error('9. Error without Message', emptyError)

    // Test 10: Deep Cause Chain (5 levels)
    let deepError: any = new Error('Level 5 - Root cause')
    for (let i = 4; i >= 1; i--) {
      const newError: any = new Error(`Level ${i} error`)
      newError.cause = deepError
      deepError = newError
    }
    logComponentApp.error('10. Deep Cause Chain (5 levels)', deepError)

    // Test 11: Try/Catch API Call
    const testApiCall = async () => {
      try {
        const response = await fetch('https://jsonplaceholder.typicode.com/posts/999999')
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`)
        }
        const data = await response.json()
        logComponentApp.info('11. API Call Success', data)
      } catch (error) {
        logComponentApp.error('11. API Call Error (try/catch)', error)
      }
    }
    testApiCall()

    console.log('\n✅ Error serialization demo complete!\n')
  }

  const handleTransportsDemo = () => {
    console.log('\n📡 TRANSPORTS DEMO\n')

    const apiLog = logger({ namespace: 'api:users' })
    const dbLog = logger({ namespace: 'db:query' })

    // Scenario 1: All four levels — every entry appears in the live viewer and window.__logs
    console.log('--- Scenario 1: All levels captured ---')
    apiLog.debug('Fetching users', { page: 1, limit: 20 })
    apiLog.info('Request success', { count: 42 })
    apiLog.warn('Rate limit approaching', { remaining: 5 })
    apiLog.error('Auth failed', { status: 401 })
    dbLog.debug('Executing query', { table: 'users' })
    dbLog.error('Query timeout', { duration: 5000 })

    // Scenario 2: Level-filtered transport alongside the capture transport
    // Only errors and warns reach the second transport
    console.log('\n--- Scenario 2: Level-filtered transport (errors + warns only) ---')
    const errorsOnlyCapture: string[] = []
    logger.configure({
      transports: [
        { write: captureEntry },
        { write: (e) => errorsOnlyCapture.push(`${e.level}: ${e.message}`), levels: ['error', 'warn'] },
      ],
    })
    const ordersLog = logger({ namespace: 'api:orders' })
    ordersLog.debug('debug — filtered out of errorsOnly transport')
    ordersLog.info('info — filtered out of errorsOnly transport')
    ordersLog.warn('warn — passes level filter')
    ordersLog.error('error — passes level filter')
    console.log('📡 errorsOnly transport captured:', errorsOnlyCapture)

    // Scenario 3: Error isolation — a crashing transport must not silence subsequent transports
    console.log('\n--- Scenario 3: Error isolation (transport throws) ---')
    logger.configure({
      transports: [
        { write: () => { throw new Error('Simulated transport crash!') } },
        { write: captureEntry }, // still runs even though the transport above threw
      ],
    })
    const isolationLog = logger({ namespace: 'demo:isolation' })
    isolationLog.error('Logged despite upstream transport crash — console still works')
    console.log('📡 Console output still works after transport threw')

    // Restore to single capture transport
    logger.configure({ transports: [{ write: captureEntry }] })

    console.log('\n📡 window.__logs total entries:', (window as any).__logs?.length)
    console.log('📡 First entry shape:', JSON.stringify((window as any).__logs?.[0], null, 2))
    console.log('\n✅ Transports demo complete! Inspect window.__logs in DevTools.\n')
  }

  // Worker management
  useEffect(() => {
    // Initialize worker
    const worker = new ExampleWorker()
    workerRef.current = worker

    // Handle worker messages
    worker.onmessage = (event: MessageEvent) => {
      const { type, message, result } = event.data

      switch (type) {
        case 'WORKER_READY':
          setWorkerStatus('ready')
          logComponentApp.info('✅ Worker ready', { message })
          break

        case 'PROCESSING_COMPLETE':
          setWorkerStatus('ready')
          logComponentApp.info('✅ Processing complete', result)
          break

        case 'DATA_PROCESSED':
          setWorkerStatus('ready')
          logComponentApp.info('✅ Data processed', result)
          break

        case 'LOGGING_TEST_COMPLETE':
          setWorkerStatus('ready')
          logComponentApp.info('✅ Worker logging test complete', result)
          break

        case 'DEDUP_TEST_COMPLETE':
          setWorkerStatus('ready')
          logComponentApp.info('✅ Worker dedup test complete', result)
          break

        case 'FILTERING_TEST_COMPLETE':
          setWorkerStatus('ready')
          logComponentApp.info('✅ Worker filtering test complete', result)
          break

        case 'ERROR_TEST_COMPLETE':
          setWorkerStatus('ready')
          logComponentApp.info('✅ Worker error test complete', result)
          break

        default:
          logComponentApp.debug('Worker message', { type, data: event.data })
      }
    }

    worker.onerror = (error) => {
      setWorkerStatus('idle')
      logComponentApp.error('❌ Worker error', error)
    }

    // Cleanup
    return () => {
      worker.terminate()
      workerRef.current = null
    }
  }, [])

  const handleWorkerTestLogging = () => {
    if (!workerRef.current || workerStatus === 'processing') return

    setWorkerStatus('processing')
    logComponentApp.info('📤 Sending logging test to worker')
    workerRef.current.postMessage({ type: 'TEST_LOGGING' })
  }

  const handleWorkerProcessing = () => {
    if (!workerRef.current || workerStatus === 'processing') return

    setWorkerStatus('processing')
    logComponentApp.info('📤 Starting processing task in worker')
    workerRef.current.postMessage({
      type: 'START_PROCESSING',
      data: { items: 10 }
    })
  }

  const handleWorkerDataProcessing = () => {
    if (!workerRef.current || workerStatus === 'processing') return

    setWorkerStatus('processing')
    const testData = [
      { id: 1, name: 'Item 1', status: 'pending', password: 'secret1' },
      { id: 2, name: 'Item 2', status: 'processing', password: 'secret2' },
      { id: 3, name: 'Item 3', status: 'complete', password: 'secret3' }
    ]

    logComponentApp.info('📤 Sending data to worker for processing', { count: testData.length })
    workerRef.current.postMessage({
      type: 'PROCESS_DATA',
      data: testData
    })
  }

  const handleWorkerDedupTest = () => {
    if (!workerRef.current || workerStatus === 'processing') return

    setWorkerStatus('processing')
    logComponentApp.info('📤 Testing dedup in worker (50 repeated logs)')
    workerRef.current.postMessage({ type: 'TEST_DEDUP' })
  }

  const handleWorkerFilteringTest = () => {
    if (!workerRef.current || workerStatus === 'processing') return

    setWorkerStatus('processing')
    const sensitiveData = {
      username: 'test_user',
      email: 'test@example.com',
      password: 'super-secret-password',
      apiKey: 'sk-1234567890',
      publicData: { name: 'Test User', role: 'admin' }
    }

    logComponentApp.info('📤 Testing field filtering in worker')
    workerRef.current.postMessage({
      type: 'TEST_FILTERING',
      data: sensitiveData
    })
  }

  const handleWorkerErrorTest = () => {
    if (!workerRef.current || workerStatus === 'processing') return

    setWorkerStatus('processing')
    logComponentApp.info('📤 Testing error handling in worker')
    workerRef.current.postMessage({ type: 'TEST_ERRORS' })
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Plslog Playground</h1>
        <p>Test your plslog library here</p>
      </header>

      <main className="app-main">
        <div className="card">
          <button onClick={() => setCount((count) => count + 1)}>
            count is {count}
          </button>
          <button onClick={handleLog} className="log-button">
            Test Plslog
          </button>
          <button onClick={handleOnceDemo} className="log-button">
            Test Once (100 logs → 1)
          </button>
          <button onClick={handleNoOnceDemo} className="log-button">
            No Once (10 logs)
          </button>
          <button onClick={handleFieldFilteringDemo} className="log-button">
            Test Field Filtering
          </button>
          <button onClick={handleConditionalLoggingDemo} className="log-button">
            🔵 Test Conditional Logging
          </button>
          <button onClick={handleAssertDemo} className="log-button">
            ⚠️ Test Assert Method
          </button>
          <button onClick={handleTruncateDemo} className="log-button">
            ✂️ Test Truncate
          </button>
          <button onClick={handleErrorSerializationDemo} className="log-button error-button">
            🔴 Test Error Serialization
          </button>

          <div style={{ marginTop: '2rem', paddingTop: '2rem', borderTop: '2px solid #333' }}>
            <h2 style={{ marginBottom: '1rem', fontSize: '1.2rem' }}>📡 Transport Examples</h2>
            <p style={{ marginBottom: '1rem', fontSize: '0.9rem', color: '#888' }}>
              Structured log entries forwarded to every registered transport. The live viewer below
              captures all logs passing the filters. <code>window.__logs</code> is also available in DevTools.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
              <button onClick={handleTransportsDemo} className="log-button">
                📡 Test Transports
              </button>
              <button
                onClick={() => { setTransportEntries([]); ;(window as any).__logs = [] }}
                style={{ fontSize: '0.85rem' }}
              >
                Clear Log
              </button>
            </div>
            {transportEntries.length > 0 ? (
              <div style={{
                background: 'rgba(0,0,0,0.4)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '6px',
                padding: '0.75rem',
                maxHeight: '220px',
                overflowY: 'auto',
                fontSize: '0.75rem',
                fontFamily: 'monospace',
              }}>
                {transportEntries.map((entry, i) => (
                  <div key={i} style={{ marginBottom: '0.3rem', display: 'flex', gap: '0.5rem', alignItems: 'baseline' }}>
                    <span style={{
                      padding: '0 4px',
                      borderRadius: '3px',
                      flexShrink: 0,
                      backgroundColor:
                        entry.level === 'error' ? '#7f1d1d' :
                        entry.level === 'warn' ? '#78350f' :
                        entry.level === 'info' ? '#1e3a5f' : '#1e293b',
                      color:
                        entry.level === 'error' ? '#fca5a5' :
                        entry.level === 'warn' ? '#fcd34d' :
                        entry.level === 'info' ? '#93c5fd' : '#94a3b8',
                    }}>
                      {entry.level}
                    </span>
                    <span style={{ color: '#94a3b8', flexShrink: 0 }}>[{entry.namespace}]</span>
                    <span style={{ color: 'rgba(255,255,255,0.8)', flex: 1 }}>{entry.message}</span>
                    <span style={{ color: '#64748b', flexShrink: 0 }}>
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{
                background: 'rgba(0,0,0,0.2)',
                border: '1px dashed rgba(255,255,255,0.15)',
                borderRadius: '6px',
                padding: '1.5rem',
                textAlign: 'center',
                fontSize: '0.85rem',
                color: '#64748b',
              }}>
                No transport entries yet — click "Test Transports" or any other demo button
              </div>
            )}
          </div>

          <div style={{ marginTop: '2rem', paddingTop: '2rem', borderTop: '2px solid #333' }}>
            <h2 style={{ marginBottom: '1rem', fontSize: '1.2rem' }}>🔧 Web Worker Examples</h2>
            <p style={{ marginBottom: '1rem', fontSize: '0.9rem', color: '#888' }}>
              Worker Status: <strong style={{ color: workerStatus === 'ready' ? '#4caf50' : workerStatus === 'processing' ? '#ff9800' : '#f44336' }}>
                {workerStatus.toUpperCase()}
              </strong>
            </p>
            <button
              onClick={handleWorkerTestLogging}
              className="log-button"
              disabled={workerStatus === 'processing'}
              style={{ opacity: workerStatus === 'processing' ? 0.6 : 1 }}
            >
              🔧 Worker: Test Logging
            </button>
            <button
              onClick={handleWorkerProcessing}
              className="log-button"
              disabled={workerStatus === 'processing'}
              style={{ opacity: workerStatus === 'processing' ? 0.6 : 1 }}
            >
              🔧 Worker: Processing Task
            </button>
            <button
              onClick={handleWorkerDataProcessing}
              className="log-button"
              disabled={workerStatus === 'processing'}
              style={{ opacity: workerStatus === 'processing' ? 0.6 : 1 }}
            >
              🔧 Worker: Process Data
            </button>
            <button
              onClick={handleWorkerDedupTest}
              className="log-button"
              disabled={workerStatus === 'processing'}
              style={{ opacity: workerStatus === 'processing' ? 0.6 : 1 }}
            >
              🔧 Worker: Test Dedup
            </button>
            <button
              onClick={handleWorkerFilteringTest}
              className="log-button"
              disabled={workerStatus === 'processing'}
              style={{ opacity: workerStatus === 'processing' ? 0.6 : 1 }}
            >
              🔧 Worker: Test Filtering
            </button>
            <button
              onClick={handleWorkerErrorTest}
              className="log-button error-button"
              disabled={workerStatus === 'processing'}
              style={{ opacity: workerStatus === 'processing' ? 0.6 : 1 }}
            >
              🔧 Worker: Test Errors
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}

export default App

