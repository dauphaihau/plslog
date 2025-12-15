// Test data for logging demonstrations
export const deepNestedObject = {
  level1: {
    name: 'First Level',
    count: 1,
    level2: {
      name: 'Second Level',
      count: 2,
      items: [
        { id: 1, name: 'Item 1', metadata: { created: new Date().toISOString(), tags: ['tag1', 'tag2'] } },
        { id: 2, name: 'Item 2', metadata: { created: new Date().toISOString(), tags: ['tag3'] } }
      ],
      level3: {
        name: 'Third Level',
        count: 3,
        handleHash: () => {
          return 'hash';
        },
        config: {
          enabled: true,
          settings: {
            theme: 'dark',
            language: 'en',
            preferences: {
              notifications: {
                email: true,
                push: false,
                sms: true
              },
              privacy: {
                shareData: false,
                analytics: true,
                cookies: {
                  essential: true,
                  marketing: false,
                  analytics: true
                }
              }
            }
          }
        },
        level4: {
          name: 'Fourth Level',
          count: 4,
          data: {
            users: [
              {
                id: 1,
                profile: {
                  name: 'John Doe',
                  email: 'john@example.com',
                  address: {
                    street: '123 Main St',
                    city: 'New York',
                    state: 'NY',
                    zip: '10001',
                    country: {
                      code: 'US',
                      name: 'United States',
                      region: {
                        name: 'North America',
                        timezone: 'EST'
                      }
                    }
                  }
                },
                permissions: {
                  read: true,
                  write: true,
                  admin: false
                }
              }
            ],
            metadata: {
              version: '1.0.0',
              build: {
                number: 1234,
                date: new Date().toISOString(),
                environment: {
                  name: 'production',
                  config: {
                    apiUrl: 'https://api.example.com',
                    timeout: 5000,
                    retries: 3
                  }
                }
              }
            }
          }
        }
      }
    }
  },
  arrays: {
    numbers: [1, 2, 3, 4, 5],
    strings: ['a', 'b', 'c'],
    mixed: [1, 'two', { three: 3 }, [4, 5]],
    nested: [
      {
        id: 1,
        children: [
          { id: '1.1', value: 'child 1.1' },
          { id: '1.2', value: 'child 1.2', nested: [{ id: '1.2.1', deep: true }] }
        ]
      },
      {
        id: 2,
        children: [
          { id: '2.1', value: 'child 2.1' }
        ]
      }
    ]
  },
  specialValues: {
    nullValue: null,
    undefinedValue: undefined,
    booleanTrue: true,
    booleanFalse: false,
    emptyString: '',
    emptyArray: [],
    emptyObject: {},
    date: new Date(),
    regex: /test/g
  }
};

