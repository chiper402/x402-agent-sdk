import { formatUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { PrivateKeyAccount } from "viem";
import { x402Client, x402HTTPClient } from "@x402/core/client";
import { ExactEvmScheme, toClientEvmSigner } from "@x402/evm";
import { makePublicClient, USDG, USDG_DECIMALS, X402_NETWORK } from "./chain.js";
import type {
  AgentWalletOptions,
  CallOptions,
  CallResult,
  PaidResult,
  PaymentTerms,
  ProbeResult,
} from "./types.js";

async function readBody(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function hostnameOf(url: string): string {
  return new URL(url).hostname.toLowerCase();
}

/**
 * Parse a 402 into terms this wallet will pay: exact scheme, USDG, Robinhood Chain.
 * Anything else is rejected — never paid.
 */
function extractTerms(http: x402HTTPClient, res: Response, body: unknown): PaymentTerms {
  const paymentRequired = http.getPaymentRequiredResponse((name) => res.headers.get(name), body);
  const accepts = (paymentRequired.accepts ?? []) as Array<Record<string, unknown>>;
  const match = accepts.find(
    (a) =>
      a.scheme === "exact" &&
      a.network === X402_NETWORK &&
      String(a.asset).toLowerCase() === USDG.toLowerCase()
  );
  if (!match) {
    const offered =
      accepts.map((a) => `${a.scheme} on ${a.network} in ${a.asset}`).join("; ") || "nothing";
    throw new Error(
      `No acceptable payment option: need exact/USDG on ${X402_NETWORK}, endpoint offers ${offered}.`
    );
  }
  const amount = String(match.amount ?? match.maxAmountRequired ?? "0");
  return {
    priceUsd: Number(formatUnits(BigInt(amount), USDG_DECIMALS)),
    amount,
    payTo: String(match.payTo ?? "unknown"),
    network: String(match.network),
    asset: String(match.asset),
    requirements: match,
    paymentRequired: paymentRequired as unknown as Record<string, unknown>,
  };
}

/**
 * Agent wallet that discovers x402 challenges, signs USDG authorizations on
 * Robinhood Chain, and retries the paid request. Holds no facilitator keys —
 * settlement gas is paid by the facilitator.
 */
export class AgentWallet {
  readonly account: PrivateKeyAccount;
  readonly maxPaymentUsd: number;
  readonly allowHosts: string[] | null;
  readonly chiperBaseUrl: string;
  private readonly http: x402HTTPClient;

  constructor(options: AgentWalletOptions) {
    if (!/^0x[0-9a-fA-F]{64}$/.test(options.privateKey)) {
      throw new Error("privateKey must be a 0x-prefixed 32-byte hex string");
    }
    this.account = privateKeyToAccount(options.privateKey);
    this.maxPaymentUsd = options.maxPaymentUsd ?? 1;
    this.allowHosts = options.allowHosts?.map((h) => h.toLowerCase()) ?? null;
    this.chiperBaseUrl = (options.chiperBaseUrl ?? "https://api.chiper402.com").replace(/\/$/, "");

    const publicClient = makePublicClient(options.rpcUrl);
    const signer = toClientEvmSigner(this.account, publicClient);
    this.http = new x402HTTPClient(
      new x402Client().register(X402_NETWORK, new ExactEvmScheme(signer))
    );
  }

  private assertHostAllowed(url: string): void {
    if (!this.allowHosts) return;
    const host = hostnameOf(url);
    if (!this.allowHosts.includes(host)) {
      throw new Error(
        `Host ${host} is not on the allowlist (${this.allowHosts.join(", ")}). Refusing to pay.`
      );
    }
  }

  /** Probe without paying. Free endpoints answer; paid ones return quote terms. */
  async probe(options: CallOptions): Promise<ProbeResult> {
    this.assertHostAllowed(options.url);
    const method = options.method ?? "POST";
    const res = await fetch(options.url, {
      method,
      headers: {
        "content-type": "application/json",
        ...options.headers,
      },
      body: method === "GET" ? undefined : JSON.stringify(options.body ?? {}),
    });
    const body = await readBody(res);
    if (res.status !== 402) return { kind: "free", status: res.status, body };
    return {
      kind: "payment_required",
      terms: extractTerms(this.http, res, body),
      challenge: body,
    };
  }

  /** Sign the quoted USDG authorization and retry with the payment header. */
  async payAndFetch(options: CallOptions, terms: PaymentTerms): Promise<PaidResult> {
    this.assertHostAllowed(options.url);
    const max = options.maxPaymentUsd ?? this.maxPaymentUsd;
    if (terms.priceUsd > max) {
      throw new Error(
        `Quoted $${terms.priceUsd} exceeds maxPaymentUsd $${max}. Raise the cap or refuse.`
      );
    }

    // Narrow to the single accepts entry we approved so the library cannot
    // select a different (pricier or wrong-asset) option.
    const narrowed = { ...terms.paymentRequired, accepts: [terms.requirements] };
    const payload = await this.http.createPaymentPayload(
      narrowed as Parameters<typeof this.http.createPaymentPayload>[0]
    );
    const paymentHeaders = this.http.encodePaymentSignatureHeader(payload);
    const method = options.method ?? "POST";
    const res = await fetch(options.url, {
      method,
      headers: {
        "content-type": "application/json",
        ...options.headers,
        ...paymentHeaders,
      },
      body: method === "GET" ? undefined : JSON.stringify(options.body ?? {}),
    });
    const body = await readBody(res);
    if (res.status === 402) {
      const reason =
        typeof body === "object" && body !== null && "error" in body
          ? String((body as { error: unknown }).error)
          : JSON.stringify(body);
      throw new Error(`Payment rejected by the endpoint: ${reason}`);
    }

    let transaction: string | null = null;
    try {
      const settle = this.http.getPaymentSettleResponse((name) => res.headers.get(name));
      transaction = settle.transaction || null;
    } catch {
      // Settlement header missing is unusual but not always fatal.
    }

    return {
      status: res.status,
      body,
      paidUsd: terms.priceUsd,
      payTo: terms.payTo,
      transaction,
    };
  }

  /**
   * One-shot: probe → if 402 and within budget, pay → return body.
   * Free endpoints short-circuit with paidUsd: 0.
   */
  async call(options: CallOptions): Promise<CallResult> {
    const probed = await this.probe(options);
    if (probed.kind === "free") {
      return {
        status: probed.status,
        body: probed.body,
        paidUsd: 0,
        payTo: null,
        transaction: null,
      };
    }
    const paid = await this.payAndFetch(options, probed.terms);
    return {
      status: paid.status,
      body: paid.body,
      paidUsd: paid.paidUsd,
      payTo: paid.payTo,
      transaction: paid.transaction,
    };
  }
}

/** Convenience constructor. */
export function createAgentWallet(options: AgentWalletOptions): AgentWallet {
  return new AgentWallet(options);
}
