import { useState } from 'react'
import logger from './libs/logger'
import './App.css'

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


function App() {
  const [count, setCount] = useState(0)

  const handleLog = () => {
    log.debug('Hello from plslog!')
  }

  const handleDedupDemo = () => {
    // Demo: Log in a loop to show deduplication
    const logger = logComponentApp.dedup(true)
    for (let i = 0; i < 100; i++) {
      logger.info('Processing item in loop')
    }
    logger.info('Loop completed!')
  }

  const handleNoDedupDemo = () => {
    // Demo: Same loop but without dedup (will spam console)
    const logger = logComponentApp.dedup(false)
    for (let i = 0; i < 10; i++) {
      logger.warn('No dedup - item ' + i)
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
          <button onClick={handleDedupDemo} className="log-button">
            Test Dedup (100 logs → 1)
          </button>
          <button onClick={handleNoDedupDemo} className="log-button">
            No Dedup (10 logs)
          </button>
          <button onClick={handleFieldFilteringDemo} className="log-button">
            Test Field Filtering
          </button>
          <button onClick={handleErrorSerializationDemo} className="log-button error-button">
            🔴 Test Error Serialization
          </button>
        </div>
      </main>
    </div>
  )
}

export default App

