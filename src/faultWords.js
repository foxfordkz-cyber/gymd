// The few words that a fault of the site may consist of. The phone writes only these and the server takes no
// others, so nothing of a diary can slip in: an error is known by its class, never by its message.
export const ERRORS = [
  ...['Error', 'TypeError', 'ReferenceError', 'RangeError', 'SyntaxError', 'URIError', 'AggregateError'],
  ...['InternalError', 'NotFoundError', 'NotAllowedError', 'NotSupportedError', 'InvalidStateError'],
  ...[
    'QuotaExceededError',
    'SecurityError',
    'NetworkError',
    'TimeoutError',
    'DataError',
    'UnknownError',
  ],
]
// A request is known by its first word: `entries/<id>` is `entries`, and what stands behind `?` is cut off.
export const REQUEST = /^(?:GET|POST|PUT|DELETE) [a-z-]{2,20} [1-5]\d\d$/
export const SCREEN = /^[a-zA-Z]{2,20}(?: [a-zA-Z]{2,20})?$/
export const VERSION = /^(?:[0-9a-f]{7,12}|dev)$/
const NAMES = '(?:Chrome|Safari|Firefox|Edge|Opera|Samsung|Yandex|Browser)'
export const BROWSER = new RegExp(
  `^${NAMES}(?: \\d{1,3})?, (?:Android|iOS|Windows|macOS|Linux|System)(?: \\d{1,3})?$`,
)
