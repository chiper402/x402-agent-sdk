import type { AgentWallet } from "./client.js";
import type { CallResult } from "./types.js";

/**
 * Typed helpers for the Chiper Intelligence API (https://api.chiper402.com).
 * Uses the same AgentWallet payment path as any other x402 resource.
 */
export class ChiperClient {
  constructor(
    private readonly wallet: AgentWallet,
    private readonly baseUrl: string = wallet.chiperBaseUrl
  ) {}

  private url(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  /** Free — machine-readable catalog of paid resources. */
  async catalog(): Promise<CallResult> {
    return this.wallet.call({ url: this.url("/v1/catalog"), body: {} });
  }

  /** Free — conversational agent over the same engine. */
  async agent(message: string): Promise<CallResult> {
    return this.wallet.call({
      url: this.url("/v1/agent"),
      body: { message },
    });
  }

  /** Paid (~$0.001) — live NYSE session status. */
  async marketPulse(): Promise<CallResult> {
    return this.wallet.call({
      url: this.url("/v1/market-pulse"),
      body: {},
      maxPaymentUsd: 0.01,
    });
  }

  /** Paid (~$0.01) — official Robinhood stock-token verify + spoof detection. */
  async stockVerify(address: string): Promise<CallResult> {
    return this.wallet.call({
      url: this.url("/v1/stock-verify"),
      body: { address },
      maxPaymentUsd: 0.05,
    });
  }

  /** Paid (~$0.02) — full token intelligence report. */
  async intel(address: string): Promise<CallResult> {
    return this.wallet.call({
      url: this.url("/v1/intel"),
      body: { address },
      maxPaymentUsd: 0.1,
    });
  }

  /** Paid (~$0.03) — GO / CAUTION / NO pre-trade verdict. */
  async riskGate(address: string, tradeUsd: number): Promise<CallResult> {
    return this.wallet.call({
      url: this.url("/v1/risk-gate"),
      body: { address, trade_usd: tradeUsd },
      maxPaymentUsd: 0.1,
    });
  }
}
