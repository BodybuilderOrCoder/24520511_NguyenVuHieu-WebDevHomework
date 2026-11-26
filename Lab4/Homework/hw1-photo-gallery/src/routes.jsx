import { Navigate } from 'react-router';
import RootLayout from './layouts/RootLayout.jsx';
import AboutPage from './pages/AboutPage.jsx';
import GalleryPage from './pages/GalleryPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import RouteError from './pages/RouteError.jsx';

/** Route map (contract: project-rules.md §C). Shared by the browser router and the tests. */
export const routes = [
  {
    path: '/',
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Navigate to="/gallery" replace /> },
      { path: 'gallery', element: <GalleryPage /> },
      { path: 'about', element: <AboutPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
