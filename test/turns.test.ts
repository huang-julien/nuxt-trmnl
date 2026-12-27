import { describe, it, expect } from 'vitest'
import { createTurns, TrmnlBusyError } from '../src/runtime/shared/turns'

const gate = () => {
  let open!: () => void
  const closed = new Promise<void>((resolve) => (open = resolve))
  return { open, closed }
}

describe('turns', () => {
  it('runs so many at once, and the others in the order they came', async () => {
    const inTurn = createTurns(2)
    const gates = Array.from({ length: 5 }, gate)
    const started: number[] = []
    let running = 0
    let most = 0
    const tasks = gates.map(({ closed }, index) =>
      inTurn(async () => {
        started.push(index)
        most = Math.max(most, ++running)
        await closed
        running--
        return index
      }),
    )
    await Promise.resolve()
    expect(started).toEqual([0, 1])

    for (const { open } of gates.toReversed()) open()
    expect(await Promise.all(tasks)).toEqual([0, 1, 2, 3, 4])
    expect(started).toEqual([0, 1, 2, 3, 4])
    expect(most).toBe(2)
  })

  it('gives the turn back when a task fails', async () => {
    const inTurn = createTurns(1)
    await expect(inTurn(() => Promise.reject(new Error('failed')))).rejects.toThrow('failed')
    await expect(
      inTurn(async () => {
        throw new Error('thrown')
      }),
    ).rejects.toThrow('thrown')
    expect(await inTurn(async () => 'next')).toBe('next')
  })

  it('refuses a task when the line is full, and takes tasks again once it moves', async () => {
    const inTurn = createTurns(1, 2)
    const { open, closed } = gate()
    const tasks = [0, 1, 2].map((index) => inTurn(() => closed.then(() => index)))

    const refused = await inTurn(async () => 'one too many').catch((error) => error)
    expect(refused).toBeInstanceOf(TrmnlBusyError)
    expect(refused.statusCode).toBe(503)

    open()
    expect(await Promise.all(tasks)).toEqual([0, 1, 2])
    expect(await inTurn(async () => 'after')).toBe('after')
  })
})
