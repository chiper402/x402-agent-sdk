/** Payment terms extracted from an x402 HTTP 402 challenge. */
export interface PaymentTerms {
  priceUsd: number;
  /** Atomic USDG units from the challenge. */
  amount: string;
  payTo: string;
  network: string;
  asset: string;
  requirements: Record<string, unknown>;
  paymentRequired: Record<string, unknown>;
}

export type ProbeResult =
  | { kind: "payment_required"; terms: PaymentTerms; challenge: unknown }
  | { kind: "free"; status: number; body: unknown };

export interface PaidResult {
  status: number;
  body: unknown;
  paidUsd: number;
  payTo: string;
  /** Settlement tx hash when the facilitator reports one. */
  transaction: string | null;
}

export interface CallResult {
  status: number;
  body: unknown;
  /** USD paid for this call; 0 when the endpoint was free. */
  paidUsd: number;
  payTo: string | null;
  transaction: string | null;
}

export interface AgentWalletOptions {
  /**
   * 0x-prefixed private key for the agent wallet.
   * Signs EIP-3009 transferWithAuthorization off-chain; the facilitator pays gas.
   */
  privateKey: `0x${string}`;
  /** Hard cap per paid call in USD. Default: 1. */
  maxPaymentUsd?: number;
  /** Optional allowlist of hostnames the wallet may pay. */
  allowHosts?: string[];
  /** Robinhood Chain RPC. Defaults to the public mainnet endpoint. */
  rpcUrl?: string;
  /**
   * Default base URL for Chiper helpers.
   * Defaults to https://api.chiper402.com
   */
  chiperBaseUrl?: string;
}

export interface CallOptions {
  url: string;
  method?: "GET" | "POST";
  body?: Record<string, unknown> | null;
  /** Override the wallet-level max payment for this call only. */
  maxPaymentUsd?: number;
  headers?: Record<string, string>;
}
