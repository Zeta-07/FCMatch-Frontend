// Only product-owned routes may be used after authentication, never arbitrary URLs.
export function tournamentReturn(value: string | null): string | null {
  return value && /^\/join\/[A-Za-z0-9_-]{32}$/.test(value) ? value : null;
}
