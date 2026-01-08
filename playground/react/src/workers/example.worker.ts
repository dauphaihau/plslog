import plslog from '../libs/logger'

// Create logger instances for the worker
const workerLogger = plslog('worker:main')
const taskLogger = plslog('worker:task')
const dataLogger = plslog('worker:data')

// Worker message handler
self.onmessage = (event: MessageEvent) => {
  const { type, data } = event.data

  workerLogger.info('Worker received message', { type, data })

  switch (type) {
    case 'START_PROCESSING':
      handleProcessing(data)
      break

    case 'PROCESS_DATA':
      handleDataProcessing(data)
      break

    case 'TEST_LOGGING':
      handleTestLogging(data)
      break

    case 'TEST_DEDUP':
      handleDedupTest()
      break

    case 'TEST_FILTERING':
      handleFilteringTest(data)
      break

    case 'TEST_ERRORS':
      handleErrorTest()
      break

    default:
      workerLogger.warn('Unknown message type', { type })
  }
}

function handleProcessing(data: any) {
  taskLogger.debug('Starting processing task')

  // Simulate processing
  for (let i = 0; i < 10; i++) {
    taskLogger.debug(`Processing item ${i}`, { index: i, total: 10 })

    // Simulate work
    const result = i * 2
    taskLogger.info('Item processed', { index: i, result })
  }

  taskLogger.info('Processing complete')

  // Send result back to main thread
  self.postMessage({
    type: 'PROCESSING_COMPLETE',
    result: { processed: 10, status: 'success' }
  })
}

function handleDataProcessing(data: any) {
  dataLogger.info('Processing data batch', { batchSize: data?.length || 0 })

  // Example: Process array of items
  if (Array.isArray(data)) {
    data.forEach((item, index) => {
      dataLogger
        .pick(['id', 'name', 'status'])
        .debug('Processing item', item)
    })
  }

  // Example: Process object with sensitive data
  if (typeof data === 'object' && data !== null) {
    dataLogger
      .omit(['password', 'token', 'secret'])
      .filterMode('redact')
      .info('Processed user data', data)
  }

  self.postMessage({
    type: 'DATA_PROCESSED',
    result: { processed: true }
  })
}

function handleTestLogging(data: any) {
  workerLogger.debug('=== WORKER LOGGING TEST ===')

  // Test all log levels
  workerLogger.debug('Debug message from worker')
  workerLogger.info('Info message from worker')
  workerLogger.warn('Warn message from worker')
  workerLogger.error('Error message from worker')

  // Test with data
  workerLogger.info('Worker state', {
    workerId: 'worker-123',
    status: 'active',
    timestamp: Date.now()
  })

  // Test method chaining
  workerLogger
    .debug('Chained debug')
    .info('Chained info')
    .warn('Chained warn')

  // Test namespace switching
  const customLogger = plslog('worker:custom')
  customLogger.info('Custom namespace logger')

  self.postMessage({
    type: 'LOGGING_TEST_COMPLETE',
    result: { success: true }
  })
}

function handleDedupTest() {
  workerLogger.info('=== DEDUP TEST IN WORKER ===')

  const logger = workerLogger.once(true)

  // Log the same message multiple times
  for (let i = 0; i < 50; i++) {
    logger.debug('Repeated message in worker')
  }

  // Different message
  logger.info('Different message')

  // Wait a bit then flush
  setTimeout(() => {
    logger.flushDedup()
    workerLogger.info('Dedup test complete - check console for aggregated logs')

    self.postMessage({
      type: 'DEDUP_TEST_COMPLETE',
      result: { success: true }
    })
  }, 200)
}

function handleFilteringTest(data: any) {
  workerLogger.info('=== FIELD FILTERING TEST IN WORKER ===')

  const sensitiveData = {
    username: 'john_doe',
    email: 'john@example.com',
    password: 'super-secret-123',
    apiKey: 'sk-1234567890',
    creditCard: '4111-1111-1111-1111',
    publicInfo: {
      name: 'John Doe',
      role: 'user'
    },
    privateInfo: {
      ssn: '123-45-6789',
      secret: 'hidden-data'
    }
  }

  // Test 1: Pick only specific fields
  workerLogger
    .pick(['username', 'email', 'publicInfo'])
    .info('1. Picked fields only', sensitiveData)

  // Test 2: Omit sensitive fields
  workerLogger
    .omit(['password', 'apiKey', 'creditCard', 'privateInfo'])
    .filterMode('hide')
    .info('2. Omitted sensitive fields', sensitiveData)

  // Test 3: Redact mode
  workerLogger
    .omit(['password', 'apiKey'])
    .filterMode('redact', '***HIDDEN***')
    .info('3. Redacted fields', sensitiveData)

  // Test 4: Type mode
  workerLogger
    .omit(['password'])
    .filterMode('type')
    .info('4. Type info for filtered fields', sensitiveData)

  self.postMessage({
    type: 'FILTERING_TEST_COMPLETE',
    result: { success: true }
  })
}

function handleErrorTest() {
  workerLogger.info('=== ERROR HANDLING TEST IN WORKER ===')

  // Test 1: Basic error
  try {
    throw new Error('Test error in worker')
  } catch (error) {
    workerLogger.error('1. Caught error in worker', error)
  }

  // Test 2: Error with cause
  try {
    const rootError = new Error('Root cause')
    const wrapperError = new Error('Wrapper error', { cause: rootError })
    throw wrapperError
  } catch (error) {
    workerLogger.error('2. Error with cause chain', error)
  }

  // Test 3: Custom error properties
  const apiError = new Error('API request failed') as any
  apiError.statusCode = 500
  apiError.endpoint = '/api/data'
  apiError.timestamp = Date.now()
  workerLogger.error('3. API error with custom props', apiError)

  // Test 4: AggregateError
  if (typeof AggregateError !== 'undefined') {
    const errors = [
      new Error('Validation error 1'),
      new Error('Validation error 2')
    ]
    const aggregateError = new AggregateError(errors, 'Multiple errors occurred')
    workerLogger.error('4. AggregateError', aggregateError)
  }

  // Test 5: Error in object
  const response = {
    success: false,
    error: new Error('Processing failed'),
    data: null
  }
  workerLogger.error('5. Error in response object', response)

  self.postMessage({
    type: 'ERROR_TEST_COMPLETE',
    result: { success: true }
  })
}

// Worker initialization
workerLogger.info('Worker initialized and ready')
workerLogger.debug('Worker logger configured', {
  namespace: 'worker:main',
  level: 'debug'
})

// Send ready message to main thread
self.postMessage({
  type: 'WORKER_READY',
  message: 'Worker is ready to process messages'
})
