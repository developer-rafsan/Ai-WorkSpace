const nextConfig = {
  // Keep a running dev server's webpack output separate from production builds.
  distDir: process.env.NODE_ENV === 'development' ? '.next-dev' : '.next-prod',
};

export default nextConfig;
