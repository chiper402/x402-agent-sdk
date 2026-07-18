/**
 * Example: probe Chiper catalog (free) then pay for a market pulse.
 *
 *   AGENT_PRIVATE_KEY=0x... npx tsx examples/basic.ts
 */
import { createAgentWallet, ChiperClient } from "../src/index.js";
import type { Hex } from "viem";

async function main(): Promise<void> {
  const key = process.env.AGENT_PRIVATE_KEY as Hex | undefined;
  if (!key) throw new Error("Set AGENT_PRIVATE_KEY");

  const wallet = createAgentWallet({
    privateKey: key,
    maxPaymentUsd: 0.05,
    allowHosts: ["api.chiper402.com"],
  });
  const chiper = new ChiperClient(wallet);

  console.log("address", wallet.account.address);

  const catalog = await chiper.catalog();
  console.log("catalog status", catalog.status, "paid", catalog.paidUsd);

  const pulse = await chiper.marketPulse();
  console.log("pulse", pulse.body);
  console.log("paidUsd", pulse.paidUsd, "tx", pulse.transaction);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
