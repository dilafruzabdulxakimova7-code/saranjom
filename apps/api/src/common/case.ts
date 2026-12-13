/** snake_case row keys to camelCase. Only top-level: jsonb columns already store camelCase. */
export function camel<T = Record<string, unknown>>(row: Record<string, unknown>): T {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), value]),
  ) as T;
}
export const camelAll = <T = Record<string, unknown>>(rows: unknown[]): T[] => rows.map((r) => camel<T>(r as Record<string, unknown>));
