import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '../routes.jsx';

export function renderRoute(url) {
  const router = createMemoryRouter(routes, { initialEntries: [url] });
  const utils = render(<RouterProvider router={router} />);
  const search = () => new URLSearchParams(router.state.location.search);
  return { ...utils, router, search };
}
