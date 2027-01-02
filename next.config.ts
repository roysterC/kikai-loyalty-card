import type { NextConfig } from "next";

// No script-src: Next's inline scripts would need nonces, which would make every page dynamic.
const securityHeaders = [
  { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Sign-in links carry a secret in the address, so no page passes its address on.
  { key: "Referrer-Policy", value: "same-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self)" },
  { key: "X-Robots-Tag", value: "noindex" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return [
      // The links in Monday emails sent before Customers had its own address.
      { source: "/", has: [{ type: "query", key: "show", value: "(?<show>.*)" }], destination: "/customers", permanent: false },
      { source: "/scanner", destination: "/settings", permanent: false },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
