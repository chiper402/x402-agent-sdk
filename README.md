# @chiper402/x402-agent-sdk

Agent wallet SDK for **x402** payments on **Robinhood Chain** (`eip155:4663`).

Agents discover an HTTP 402 challenge, sign an EIP-3009 USDG authorization
off-chain, and retry the request. The facilitator settles on-chain and pays
gas. No API keys. No subscriptions.

[Chiper](https://chiper402.com) intelligence endpoints are first-class helpers.
The same wallet can call **any** compatible x402 resource that settles USDG
on Robinhood Chain.

## Install

```bash
npm install @chiper402/x402-agent-sdk
```

## Quickstart

```ts
import { createAgentWallet, ChiperClient } from "@chiper402/x402-agent-sdk";

const wallet = createAgentWallet({
  privateKey: process.env.AGENT_PRIVATE_KEY as `0x${string}`,
  maxPaymentUsd: 0.05,
  allowHosts: ["api.chiper402.com"],
});

const chiper = new ChiperClient(wallet);

// Free
const catalog = await chiper.catalog();

// Paid (~$0.01) — spoof check before a trade
const verify = await chiper.stockVerify("0x…");

// Paid (~$0.03) — GO / CAUTION / NO
const gate = await chiper.riskGate("0x…", 500);

console.log(gate.body, gate.paidUsd, gate.transaction);
```

### Call any x402 URL

```ts
const result = await wallet.call({
  url: "https://api.chiper402.com/v1/market-pulse",
  body: {},
  maxPaymentUsd: 0.01,
});
```

## CLI

```bash
export AGENT_PRIVATE_KEY=0x…
npx x402-agent catalog
npx x402-agent pulse
npx x402-agent verify 0x…
npx x402-agent risk 0x… 500
npx x402-agent call https://api.chiper402.com/v1/intel '{"address":"0x…"}'
```

Fund the key with **USDG** on Robinhood Chain. Payments are gasless for the
agent (the facilitator pays gas).

## Safety knobs

| Option | Purpose |
|---|---|
| `maxPaymentUsd` | Hard cap per paid call |
| `allowHosts` | Only pay hosts on this list |
| `chiperBaseUrl` | Override Chiper API base |

The wallet only accepts challenges that offer:

- scheme `exact`
- network `eip155:4663`
- asset USDG (`0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168`)

Anything else is refused.

## Chiper resources

| Helper | Endpoint | Typical price |
|---|---|---|
| `catalog()` | `POST /v1/catalog` | free |
| `agent(msg)` | `POST /v1/agent` | free |
| `marketPulse()` | `POST /v1/market-pulse` | $0.001 |
| `stockVerify(addr)` | `POST /v1/stock-verify` | $0.01 |
| `intel(addr)` | `POST /v1/intel` | $0.02 |
| `riskGate(addr, usd)` | `POST /v1/risk-gate` | $0.03 |

Live API: [https://api.chiper402.com](https://api.chiper402.com)

## License

MIT © Chiper402
