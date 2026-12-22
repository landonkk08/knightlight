import { addCsp } from '../scripts/csp.mjs';

const page = '<head><meta charset="UTF-8" /><script>hello()</script><script type="module" src="./a.js"></script></head>';

test('the page only allows its own scripts and chess.com’s API', () => {
  const html = addCsp(page);
  const rule = /<meta http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)![1];
  expect(rule).toContain("default-src 'none'");
  expect(rule).toContain('connect-src https://api.chess.com;');
  // The hash is of the inline script only: echo -n 'hello()' | openssl dgst -sha256 -binary | base64
  expect(rule).toMatch(/script-src 'self' 'sha256-mTytrf2QssaOZNGNRT1WCtMRd3ocH8LJxQQu5qMUanU=';/);
  expect(rule).not.toMatch(/script-src[^;]*unsafe/);
  expect(html.indexOf('Content-Security-Policy')).toBeLessThan(html.indexOf('<script>'));
});

test('Windows line endings give the same rule, as browsers read them the same', () => {
  const rule = (s: string) => /content="([^"]+)"/.exec(addCsp(s))![1];
  expect(rule('<meta charset="UTF-8" /><script>a\r\nb</script>')).toBe(rule('<meta charset="UTF-8" /><script>a\nb</script>'));
});
