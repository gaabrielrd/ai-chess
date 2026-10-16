import { createBrowserRouter, type RouteObject } from 'react-router';
import { StyleguidePage } from '@/app/components/StyleguidePage';
import { App } from '@/app/App';
import { NotFound, RouteErrorFallback } from '@/app/components/RouteErrorFallback';
import { LocalGamesPage } from '@/features/games';
import { loadAdminPage } from '@/features/admin';
import { loadFirebasePage } from '@/features/access';
import { HomePage } from '@/features/home';

/**
 * Definicao das rotas, separada do router para permitir montar a mesma
 * arvore com um router de memoria nos testes.
 */
export const routes: RouteObject[] = [
  {
    path: '/',
    element: <App />,
    // Captura erros do layout e de qualquer rota filha sem errorElement proprio.
    errorElement: <RouteErrorFallback />,
    children: [
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: 'firebase',
        lazy: loadFirebasePage,
      },
      { path: 'admin', lazy: loadAdminPage },
      { path: 'local', element: <LocalGamesPage /> },
      {
        path: 'firebase/:gameId',
        lazy: loadFirebasePage,
      },
      { path: 'local/:gameId', element: <LocalGamesPage /> },
      {
        // Referência viva do sistema visual local.
        path: 'styleguide',
        element: <StyleguidePage />,
      },
      {
        // Qualquer endereco desconhecido cai aqui, dentro do layout.
        path: '*',
        element: <NotFound />,
      },
    ],
  },
];

export const router = createBrowserRouter(routes);
