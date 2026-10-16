import {
  callAccess,
  parseAccessRequest,
  type AccessRequest,
  type RequestCursor,
  type RequestStatus,
} from '@/features/access';
export interface RequestPage {
  items: AccessRequest[];
  nextCursor: RequestCursor | null;
}
export interface AdminRequestsService {
  list: (status: RequestStatus, cursor: RequestCursor | null) => Promise<RequestPage>;
  decide: (email: string, decision: 'approved' | 'rejected') => Promise<AccessRequest>;
}
export function createAdminRequestsService(): AdminRequestsService {
  return {
    async list(status, cursor) {
      const data = (await callAccess({
        action: 'list',
        status,
        cursor,
      })) as Partial<RequestPage> | null;
      if (
        !data ||
        !Array.isArray(data.items) ||
        !('nextCursor' in data) ||
        (data.nextCursor !== null &&
          (!data.nextCursor ||
            typeof data.nextCursor.email !== 'string' ||
            typeof data.nextCursor.createdAt !== 'string' ||
            !Number.isFinite(Date.parse(data.nextCursor.createdAt))))
      )
        throw new Error('Página incompatível.');
      const items = data.items.map(parseAccessRequest);
      if (items.some((item) => item.status !== status)) throw new Error('Situação incompatível.');
      return { items, nextCursor: data.nextCursor };
    },
    async decide(email, decision) {
      const data = (await callAccess({ action: 'decide', email, decision })) as {
        request?: unknown;
      } | null;
      const result = parseAccessRequest(data?.request);
      if (result.email !== email || result.status !== decision)
        throw new Error('Decisão incompatível.');
      return result;
    },
  };
}
