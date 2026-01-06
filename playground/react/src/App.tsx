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
        </div>
      </main>
    </div>
  )
}

export default App

