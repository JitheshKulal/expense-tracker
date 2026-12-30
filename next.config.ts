import type { NextConfig } from "next";

const config: NextConfig = { devIndicators: false, agentRules: false, turbopack: { root: __dirname } };

export default config;
