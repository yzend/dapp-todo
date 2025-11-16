import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { aeneid } from "@story-protocol/core-sdk";
import {
  mainnet,
  polygon,
  optimism,
  arbitrum,
  base,
  sepolia,
  hardhat,
  localhost,
} from "wagmi/chains";

// 如果环境变量中有自定义 RPC URL，则使用它配置 aeneid 链

export const web3Config = getDefaultConfig({
  appName: "Test Story App",
  projectId: import.meta.env.VITE_PUBLIC_WALLET_CONNECT_PROJECT_ID as string,
  chains: [
    aeneid,
    localhost,
    hardhat,
    mainnet,
    polygon,
    optimism,
    arbitrum,
    base,
    sepolia,
  ],
});
