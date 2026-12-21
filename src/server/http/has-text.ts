/** Created by AA-009. Modified by AA-027. */
export function hasText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}
