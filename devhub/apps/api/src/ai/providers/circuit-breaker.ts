/** Plan 11.3: after 3 consecutive failures a provider is skipped for 5 minutes. */
export class CircuitBreaker {
  private readonly failures = new Map<string, number>();
  private readonly openUntil = new Map<string, number>();

  constructor(
    private readonly threshold = 3,
    private readonly cooldownMs = 5 * 60 * 1000,
    private readonly now: () => number = Date.now,
  ) {}

  isOpen(name: string): boolean {
    const until = this.openUntil.get(name);
    if (until === undefined) return false;
    if (this.now() >= until) {
      this.openUntil.delete(name);
      this.failures.delete(name);
      return false;
    }
    return true;
  }

  success(name: string): void {
    this.failures.delete(name);
  }

  failure(name: string): void {
    const n = (this.failures.get(name) ?? 0) + 1;
    this.failures.set(name, n);
    if (n >= this.threshold) this.openUntil.set(name, this.now() + this.cooldownMs);
  }
}
