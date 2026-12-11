/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Standalone output is used by the Docker image only (see Dockerfile).
  ...(process.env.STANDALONE === "1" ? { output: "standalone" } : {}),
  poweredByHeader: false,
  // Old flat tabs never had their own URLs, but these entries keep links that people
  // bookmarked against the old names working after the back office was regrouped.
  redirects: async () => [
    { source: "/app/back-office/dashboard", destination: "/app/back-office/overview", permanent: true },
    { source: "/app/back-office/sales", destination: "/app/back-office/sales/receipts", permanent: true },
    { source: "/app/back-office/shifts", destination: "/app/back-office/sales/shifts", permanent: true },
    { source: "/app/back-office/inventory", destination: "/app/back-office/inventory/products", permanent: true },
    { source: "/app/back-office/ledger", destination: "/app/back-office/inventory/ledger", permanent: true },
    { source: "/app/back-office/purchasing", destination: "/app/back-office/purchasing/orders", permanent: true },
    { source: "/app/back-office/parties", destination: "/app/back-office/customers", permanent: true },
    { source: "/app/back-office/crm", destination: "/app/back-office/crm/pipeline", permanent: true },
    { source: "/app/back-office/hr", destination: "/app/back-office/staff/attendance", permanent: true },
    { source: "/app/back-office/staff", destination: "/app/back-office/staff/attendance", permanent: true },
    { source: "/app/back-office/accounting", destination: "/app/back-office/accounting/journal", permanent: true },
    { source: "/app/back-office/expenses", destination: "/app/back-office/accounting/expenses", permanent: true },
  ],
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
      ],
    },
  ],
};
export default nextConfig;
