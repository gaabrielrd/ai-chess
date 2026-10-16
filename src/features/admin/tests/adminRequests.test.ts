import { expect, it, vi } from 'vitest';
const call = vi.hoisted(() => vi.fn());
vi.mock('@/features/access', async (original) => ({
  ...(await original<typeof import('@/features/access')>()),
  callAccess: call,
}));
import { createAdminRequestsService } from '../services/adminRequests';
const entry = {
  uid: 'alice',
  email: 'alice@example.com',
  status: 'pending',
  createdAt: '2026-10-16T00:00:00.000Z',
};
it('valida listagem, cursor e decisão na fronteira do serviço', async () => {
  const service = createAdminRequestsService(),
    cursor = { email: entry.email, createdAt: entry.createdAt };
  call.mockResolvedValueOnce({ items: [entry], nextCursor: cursor });
  expect(await service.list('pending', null)).toEqual({ items: [entry], nextCursor: cursor });
  expect(call).toHaveBeenLastCalledWith({ action: 'list', status: 'pending', cursor: null });
  call.mockResolvedValueOnce({ items: [], nextCursor: null });
  expect(await service.list('pending', cursor)).toEqual({ items: [], nextCursor: null });
  for (const data of [
    null,
    {},
    { items: [], nextCursor: {} },
    { items: [entry], nextCursor: { email: entry.email, createdAt: 'bad' } },
    { items: [{ ...entry, status: 'approved' }], nextCursor: null },
  ]) {
    call.mockResolvedValueOnce(data);
    await expect(service.list('pending', null)).rejects.toThrow();
  }
  const decided = {
    ...entry,
    status: 'approved',
    reviewedAt: entry.createdAt,
    reviewedByUid: 'admin',
  };
  call.mockResolvedValueOnce({ request: decided });
  expect(await service.decide(entry.email, 'approved')).toEqual(decided);
  expect(call).toHaveBeenLastCalledWith({
    action: 'decide',
    email: entry.email,
    decision: 'approved',
  });
  for (const data of [
    null,
    { request: entry },
    { request: { ...decided, email: 'other@example.com' } },
  ]) {
    call.mockResolvedValueOnce(data);
    await expect(service.decide(entry.email, 'approved')).rejects.toThrow();
  }
});
