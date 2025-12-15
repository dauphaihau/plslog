import { useState } from 'react'
import logger from './libs/logger'
import './App.css'
import { deepNestedObject } from './data/deep-nested-object'

const log = logger({
  namespace: 'component',
})

const logService = logger({
  namespace: 'service:api',
})

log.debug('Hello from component!')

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
        </div>
      </main>
    </div>
  )
}

export default App

