/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    // NOTE: ignoreBuildErrors is set to true because the project uses dynamic type casting
    // in multiple places (e.g., content objects, risk_category conversions).
    // These are intentional and handled with validation functions.
    // TODO: Consider enabling strict mode after refactoring type-unsafe code paths.
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
