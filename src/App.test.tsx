import { render, screen, within } from '@testing-library/react';
import App from './App';

test('shows the name, the tagline and the lantern logo', () => {
  const { container } = render(<App />);
  expect(screen.getByRole('heading', { name: 'Knightlight' })).toBeInTheDocument();
  expect(screen.getByText('Shine a light on your chess games.')).toBeInTheDocument();
  expect(within(screen.getByRole('banner')).getByText('Knightlight')).toBeInTheDocument();
  const logos = container.querySelectorAll('svg.logo');
  expect(logos).toHaveLength(2);
  for (const l of logos) expect(l).toHaveAttribute('aria-hidden', 'true');
  expect(container).not.toHaveTextContent('♞');
});

test('no page or file still uses the old name', () => {
  const files = import.meta.glob<string>(['/index.html', '/README.md', '/public/favicon.svg', '/src/ui/*.tsx', '!/src/**/*.test.tsx'], {
    query: '?raw',
    import: 'default',
    eager: true,
  });
  expect(Object.keys(files).length).toBeGreaterThan(6);
  expect(files['/index.html']).toContain('<title>Knightlight</title>');
  for (const [file, text] of Object.entries(files)) expect(text, file).not.toMatch(/Chess Review|♞|&#9822;/);
});
