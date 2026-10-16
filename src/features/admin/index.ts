export async function loadAdminPage() {
  const { AdminPage } = await import('./components/AdminPage');
  return { Component: AdminPage };
}
