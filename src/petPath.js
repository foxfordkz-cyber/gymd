// A path with numbers in it: every number gets its space and one decimal.
export const d = (parts, ...values) =>
  parts.reduce((path, part, i) => `${path} ${Math.round(values[i - 1] * 10) / 10} ${part}`)
