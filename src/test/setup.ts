import '@testing-library/jest-dom/vitest';

// jsdom has no scrolling.
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
