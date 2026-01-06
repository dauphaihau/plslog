import { useState } from 'react'
import logger from './libs/logger'
import './App.css'
import { deepNestedObject } from './data/deep-nested-object'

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
        </div>
      </main>
    </div>
  )
}

export default App

