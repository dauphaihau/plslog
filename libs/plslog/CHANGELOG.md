# Changelog

## 1.2.0 (2026-04-26)

### Features

* add pluggable transports for structured log forwarding ([45e46dd](https://github.com/dauphaihau/plslog/commit/45e46dd02c9aa950a7fdd8f10e2f33259e6236b0))
* add truncate() method for fields, string, and array dimensions ([d3f5542](https://github.com/dauphaihau/plslog/commit/d3f554265ab51321ae166f95eec7b5de599023f6))
* conditional logging ([009a561](https://github.com/dauphaihau/plslog/commit/009a561669f9321673f37b1c5fe53047ab0b707e))
* **deduplication:** implement deduplication feature for logging with configurable options ([28cef25](https://github.com/dauphaihau/plslog/commit/28cef25d9d723a26fc2bd3a56558d137c1b0f357))
* **error-serialization:** implement comprehensive error serialization with customizable options and sanitization for sensitive data ([2bb258f](https://github.com/dauphaihau/plslog/commit/2bb258f4896ad33e7d854c08c39a7157f5adf217))
* **field-filtering:** introduce field filtering feature for enhanced data privacy and security ([999aebb](https://github.com/dauphaihau/plslog/commit/999aebbfa761ae65fbd419b407fa2a51f817e36a))
* **namespace:** add namespace method for dynamic logging and enhance tests for method chaining and filtering ([353f123](https://github.com/dauphaihau/plslog/commit/353f12379b3457f4535846484461e169de72bed5))
* **namspace:** allow direct namespace in constructor ([ee0546d](https://github.com/dauphaihau/plslog/commit/ee0546d50a22892ef26feb9bcb24d4bd4dcc022f))

### Bug Fixes

* bundle pretty-format to prevent version conflict in consumer projects ([e60c04c](https://github.com/dauphaihau/plslog/commit/e60c04cb023feaf95b0c6d6ecf23c41ed76b33a1))
* escape regex special chars in namespace patterns and reset assert state ([c85b41d](https://github.com/dauphaihau/plslog/commit/c85b41df28f961850cf32ff71a93d2f5fc1ae420))
* resolve pretty-format ESM interop crash in consumer bundles ([b43e492](https://github.com/dauphaihau/plslog/commit/b43e4927d2dcf1eab11ecd2dcd4df0ccbc552fbd))
* resolve pretty-format ESM/CJS interop crash in consumer bundles ([12e9af1](https://github.com/dauphaihau/plslog/commit/12e9af1a2fb99a747bd611b3b33a5f894e8c6314))

### Performance Improvements

* optimize hot path performance across logging pipeline ([e6581b5](https://github.com/dauphaihau/plslog/commit/e6581b52ddb9b9eb247f36bdb4ec1a0d77c92c16))
