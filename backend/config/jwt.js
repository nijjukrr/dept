const DEV_FALLBACK_SECRET = 'cse_portal_inmemory_jwt_secret_2026';

function resolveJwtSecret() {
  const secret = process.env.JWT_SECRET && process.env.JWT_SECRET.trim();
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd && (!secret || secret === DEV_FALLBACK_SECRET)) {
    throw new Error('FATAL: JWT_SECRET environment variable must be configured with a strong secret in production.');
  }

  return secret || DEV_FALLBACK_SECRET;
}

module.exports = {
  JWT_SECRET: resolveJwtSecret(),
};
