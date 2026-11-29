const MAX_CLIENT_RTT_MS = 400;

export class RttTracker {
  private ms = 0;

  public update(sentAt: number, receivedAt: number = Date.now()): void {
    this.ms = Math.min(MAX_CLIENT_RTT_MS, Math.max(0, receivedAt - sentAt));
  }

  public get(): number {
    return this.ms;
  }

  public reset(): void {
    this.ms = 0;
  }
}
