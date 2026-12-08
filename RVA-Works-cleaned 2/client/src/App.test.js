import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the homepage mission section', () => {
  render(<App />);
  expect(screen.getByRole('heading', { name: /our mission/i })).toBeInTheDocument();
});
