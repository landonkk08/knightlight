// Adds a Content-Security-Policy to the built page: it may only run its own scripts and
// only talk to chess.com's API. The hashes are worked out here, so editing the inline
// script in index.html needs nothing extra.
import { createHash } from 'node:crypto';

export function addCsp(html) {
  const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, code]) => {
    const asBrowsersReadIt = code.replace(/\r\n?/g, '\n');
    return `'sha256-${createHash('sha256').update(asBrowsersReadIt).digest('base64')}'`;
  });
  const rule = [
    "default-src 'none'",
    `script-src ${["'self'", ...hashes].join(' ')}`,
    "worker-src 'self'",
    'connect-src https://api.chess.com',
    "style-src 'self' 'unsafe-inline'", // the board sets inline styles
    "font-src 'self'",
    "img-src 'self' data:",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  // Right after the charset, before anything it should cover.
  const charset = /<meta charset="UTF-8"\s*\/?>/i;
  if (!charset.test(html)) throw new Error('addCsp: no <meta charset="UTF-8"> to put the rule after');
  return html.replace(charset, (tag) => `${tag}\n    <meta http-equiv="Content-Security-Policy" content="${rule}" />`);
}
