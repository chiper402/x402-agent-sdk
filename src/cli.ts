#!/usr/bin/env node
import { createAgentWallet } from "./client.js";
import { ChiperClient } from "./chiper.js";
import type { Hex } from "viem";

/**
 * Minimal CLI for agents and demos.
 *
 *   AGENT_PRIVATE_KEY=0x... npx x402-agent catalog
 *   AGENT_PRIVATE_KEY=0x... npx x402-agent pulse
 *   AGENT_PRIVATE_KEY=0x... npx x402-agent verify 0x...
 *   AGENT_PRIVATE_KEY=0x... npx x402-agent call https://api.chiper402.com/v1/market-pulse
 */

function usage(): never {
  console.error(`Usage:
  x402-agent catalog
  x402-agent pulse
  x402-agent verify <address>
  x402-agent intel <address>
  x402-agent risk <address> <trade_usd>
  x402-agent agent <message>
  x402-agent call <url> [json-body]

Set AGENT_PRIVATE_KEY to a 0x-prefixed key funded with USDG on Robinhood Chain.
Optional: CHIPER_API_URL (default https://api.chiper402.com), MAX_PAYMENT_USD`);
  process.exit(1);
}

async function main(): Promise<void> {
  const key = process.env.AGENT_PRIVATE_KEY as Hex | undefined;
  if (!key) {
    console.error("Set AGENT_PRIVATE_KEY");
    usage();
  }

  const wallet = createAgentWallet({
    privateKey: key,
    maxPaymentUsd: Number(process.env.MAX_PAYMENT_USD ?? "1"),
    chiperBaseUrl: process.env.CHIPER_API_URL,
    allowHosts: process.env.ALLOW_HOSTS?.split(",").map((h) => h.trim()).filter(Boolean),
  });
  const chiper = new ChiperClient(wallet);

  const [cmd, ...rest] = process.argv.slice(2);
  if (!cmd) usage();

  let result;
  switch (cmd) {
    case "catalog":
      result = await chiper.catalog();
      break;
    case "pulse":
      result = await chiper.marketPulse();
      break;
    case "verify":
      if (!rest[0]) usage();
      result = await chiper.stockVerify(rest[0]);
      break;
    case "intel":
      if (!rest[0]) usage();
      result = await chiper.intel(rest[0]);
      break;
    case "risk":
      if (!rest[0] || rest[1] === undefined) usage();
      result = await chiper.riskGate(rest[0], Number(rest[1]));
      break;
    case "agent":
      if (!rest.length) usage();
      result = await chiper.agent(rest.join(" "));
      break;
    case "call": {
      if (!rest[0]) usage();
      const body = rest[1] ? (JSON.parse(rest[1]) as Record<string, unknown>) : {};
      result = await wallet.call({ url: rest[0], body });
      break;
    }
    default:
      usage();
  }

  console.log(
    JSON.stringify(
      {
        status: result.status,
        paidUsd: result.paidUsd,
        payTo: result.payTo,
        transaction: result.transaction,
        body: result.body,
      },
      null,
      2
    )
  );
  if (result.status >= 400) process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
