import { expect, test } from 'bun:test'
import { name } from '../src/index.ts'

test('project is named aerial', () => {
  expect(name).toBe('aerial')
})