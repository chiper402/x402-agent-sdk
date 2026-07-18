import { createPublicClient, defineChain, getAddress, http } from "viem";
import type { Address } from "viem";

/** Robinhood Chain mainnet. */
export const CHAIN_ID = 4663;
export const X402_NETWORK = `eip155:${CHAIN_ID}` as const;
export const DEFAULT_RPC = "https://rpc.mainnet.chain.robinhood.com";
export const BLOCKSCOUT = "https://robinhoodchain.blockscout.com";

/** USDG (Global Dollar) — canonical x402 settlement asset on Robinhood Chain. */
export const USDG: Address = getAddress("0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168");
export const USDG_DECIMALS = 6;

export const chain = defineChain({
  id: CHAIN_ID,
  name: "Robinhood Chain",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [DEFAULT_RPC] } },
  blockExplorers: { default: { name: "Blockscout", url: BLOCKSCOUT } },
});

/** Internal read-only client for the x402 EVM signer adapter. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function makePublicClient(rpcUrl: string = DEFAULT_RPC): any {
  return createPublicClient({ chain, transport: http(rpcUrl) });
}
