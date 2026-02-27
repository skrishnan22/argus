/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // Mark DuckDB as external - it's a native module that can't be bundled
    serverComponentsExternalPackages: ['duckdb'],
  },
};

export default nextConfig;
