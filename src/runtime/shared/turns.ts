/** Thrown when too many are already waiting for a turn. Answered as a 503: the device asks again. */
export class TrmnlBusyError extends Error {
  status = 503
  statusCode = 503
  statusText = 'Too many screens are being rendered'

  constructor() {
    super('[nuxt-trmnl] Too many screens are being rendered: this one was refused.')
    this.name = 'TrmnlBusyError'
  }
}

/**
 * Lets `max` tasks run at once, and the others wait their turn in the order they came.
 * With `maxWaiting`, a task that would be one too many in the line is refused with a `TrmnlBusyError`.
 */
export function createTurns(max: number, maxWaiting = Number.POSITIVE_INFINITY) {
  let running = 0
  const waiting: (() => void)[] = []

  return async function inTurn<T>(task: () => Promise<T>): Promise<T> {
    if (running < max) running++
    else if (waiting.length >= maxWaiting) throw new TrmnlBusyError()
    // whoever finishes hands its place over, so the count does not change
    else await new Promise<void>((resolve) => waiting.push(resolve))
    try {
      return await task()
    } finally {
      const next = waiting.shift()
      if (next) next()
      else running--
    }
  }
}
