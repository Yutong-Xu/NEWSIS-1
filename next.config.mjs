/** @type {import('next').NextConfig} */
const isStaticExport = process.env.STATIC_EXPORT === '1';
const isGitHubPages = process.env.GITHUB_PAGES === '1';
const nextConfig = {
  ...(isStaticExport ? { output: 'export', trailingSlash: true, images: { unoptimized: true }, ...(isGitHubPages ? { basePath: '/NEWSIS-1' } : {}) } : {}),
  devIndicators: false,
  allowedDevOrigins: ['127.0.0.1'],
  ...(!isStaticExport ? {
    async headers() {
      return [{ source: '/:path*', headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000' },
      ] }]
    },
  } : {}),
  images: {
    unoptimized: true,
  },
}

export default nextConfig
