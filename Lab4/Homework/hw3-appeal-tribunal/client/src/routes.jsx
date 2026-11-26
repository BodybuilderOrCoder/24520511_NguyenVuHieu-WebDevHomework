import { Navigate } from 'react-router';
import AppLayout from './layouts/AppLayout.jsx';
import DossierLayout from './layouts/DossierLayout.jsx';
import AppealPage from './pages/AppealPage.jsx';
import DossierDetail from './pages/DossierDetail.jsx';
import DossierRoute from './pages/DossierRoute.jsx';
import MatrixPage from './pages/MatrixPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
import RouteError from './pages/RouteError.jsx';

/**
 * Route map (contract: project-rules.md §E). ONE dynamic segment `:playerID` serves every dossier —
 * nothing like /dossier/himass or /dossier/tanvuu is hardcoded.
 */
export const routes = [
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Navigate to="/dossier" replace /> },
      {
        path: 'dossier',
        element: <DossierLayout />,
        children: [
          { index: true, element: <MatrixPage /> },
          {
            path: ':playerID',
            element: <DossierRoute />,
            children: [
              { index: true, element: <DossierDetail /> },
              { path: 'appeal', element: <AppealPage /> },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
