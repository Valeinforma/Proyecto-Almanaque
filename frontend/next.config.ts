import type { NextConfig } from "next";

const desarrollo = process.env.NODE_ENV === "development";
const authDomain =
  process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "techfix-manager-4730.firebaseapp.com";
// Solo en "modo directo" el navegador llama al backend sin el proxy.
const api = process.env.NEXT_PUBLIC_API_URL ?? "";

// Política de contenido: lo propio, más lo que necesita el login con Google.
// 'unsafe-inline' en scripts lo requiere Next sin nonces.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://apis.google.com${desarrollo ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://www.googleapis.com ${api}${desarrollo ? " ws:" : ""}`,
  `frame-src https://${authDomain} https://accounts.google.com https://apis.google.com`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers() {
    return Promise.resolve([
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ]);
  },
};

export default nextConfig;
