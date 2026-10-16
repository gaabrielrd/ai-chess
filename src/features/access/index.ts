export async function loadFirebasePage() {
  const { FirebasePage } = await import('./components/FirebasePage');
  return { Component: FirebasePage };
}

export { AccessProvider } from './components/AccessProvider';
export { HeaderAccount } from './components/HeaderAccount';
