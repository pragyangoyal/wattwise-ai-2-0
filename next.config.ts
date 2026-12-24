import type { NextConfig } from 'next';
const renderBackendUrl = process.env.RENDER_BACKEND_URL?.trim();
const renderBackendOrigin = renderBackendUrl ? new URL(renderBackendUrl) : undefined;

if (renderBackendOrigin && renderBackendOrigin.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(renderBackendOrigin.hostname)) {
  throw new Error('RENDER_BACKEND_URL must use HTTPS outside local development.');
}
if (renderBackendOrigin && (renderBackendOrigin.username || renderBackendOrigin.password || renderBackendOrigin.search || renderBackendOrigin.hash || !['', '/'].includes(renderBackendOrigin.pathname))) {
  throw new Error('RENDER_BACKEND_URL must be a bare origin without credentials, path, query, or fragment.');
}

const config: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  serverExternalPackages: [],
  async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'DENY' },
    ] }];
  },
  async rewrites() {
    if (!renderBackendOrigin) return [];
    return {
      beforeFiles: [{
        source: '/api/:path*',
        destination: `${renderBackendOrigin.origin}/api/:path*`,
      }],
    };
  },
};
export default config;
