const crypto = require('crypto');

/**
 * Generates a URL-safe unique token used to identify an inspection endpoint,
 * e.g. https://your-host/capture/aB3xQ9kLmP2z
 */
function generateToken(length = 12) {
  return crypto
    .randomBytes(length)
    .toString('base64')
    .replace(/\+/g, '0')
    .replace(/\//g, '1')
    .replace(/=/g, '')
    .slice(0, length);
}

module.exports = { generateToken };
