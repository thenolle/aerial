// Typed-array reads are `number | undefined` under noUncheckedIndexedAccess.
export function at(values: ArrayLike<number>, index: number): number {
  return values[index] as number
}
