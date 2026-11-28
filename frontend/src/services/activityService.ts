import { apiClient } from './api';
import type {
  ActivityPriority,
  ActivityStatus,
  ActivityType,
  RegardingEntityType,
} from '../types/accountContact';
import type {
  ActivityOverview,
  ActivityRecord,
  ActivityScheduleBucket,
  PagedActivities,
  RegardingRecordOption,
  SaveActivityRequest,
} from '../types/activity';

export function formatActivityTypeLabel(type: ActivityType): string {
  return type === 'PhoneCall' ? 'Phone Call' : type;
}

export function formatActivityStatusLabel(status: ActivityStatus): string {
  return status === 'InProgress' ? 'In Progress' : status;
}

export function getRegardingEntityPath(type: RegardingEntityType, id: string): string | null {
  switch (type) {
    case 'Lead':
      return `/leads/${id}`;
    case 'Account':
      return `/accounts/${id}`;
    case 'Contact':
      return `/contacts/${id}`;
    case 'Opportunity':
      return `/opportunities/${id}`;
    default:
      return null;
  }
}

/** Convert UTC ISO timestamp into local `YYYY-MM-DDTHH:mm` for `<input type="datetime-local">`. */
export function utcIsoToLocalDateTimeInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Convert local `YYYY-MM-DDTHH:mm` string from `<input type="datetime-local">` into UTC ISO-8601. */
export function localDateTimeInputToUtcIso(localValue: string): string | null {
  if (!localValue.trim()) return null;
  const d = new Date(localValue);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString();
}

export const activityService = {
  list: async (params: {
    page?: number;
    pageSize?: number;
    search?: string;
    activityType?: ActivityType | '';
    status?: ActivityStatus | '';
    priority?: ActivityPriority | '';
    regardingEntityType?: RegardingEntityType | '';
    regardingEntityId?: string;
    scheduleBucket?: ActivityScheduleBucket;
    sortBy?: string;
    sortDirection?: 'asc' | 'desc';
  }): Promise<PagedActivities> => {
    const cleanParams = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 10,
      search: params.search || undefined,
      activityType: params.activityType || undefined,
      status: params.status || undefined,
      priority: params.priority || undefined,
      regardingEntityType: params.regardingEntityType || undefined,
      regardingEntityId: params.regardingEntityId || undefined,
      scheduleBucket:
        params.scheduleBucket && params.scheduleBucket !== 'all'
          ? params.scheduleBucket
          : undefined,
      sortBy: params.sortBy || 'dueDate',
      sortDirection: params.sortDirection || 'asc',
    };
    const res = await apiClient.get<PagedActivities>('/activities', { params: cleanParams });
    return res.data;
  },

  overview: async (limit = 6): Promise<ActivityOverview> => {
    const res = await apiClient.get<ActivityOverview>('/activities/overview', { params: { limit } });
    return res.data;
  },

  regardingOptions: async (entityType: RegardingEntityType): Promise<RegardingRecordOption[]> => {
    const res = await apiClient.get<RegardingRecordOption[]>('/activities/regarding-options', {
      params: { entityType },
    });
    return res.data;
  },

  getById: async (id: string): Promise<ActivityRecord> => {
    const res = await apiClient.get<ActivityRecord>(`/activities/${id}`);
    return res.data;
  },

  create: async (payload: SaveActivityRequest): Promise<ActivityRecord> => {
    const res = await apiClient.post<ActivityRecord>('/activities', payload);
    return res.data;
  },

  update: async (id: string, payload: SaveActivityRequest): Promise<ActivityRecord> => {
    const res = await apiClient.put<ActivityRecord>(`/activities/${id}`, payload);
    return res.data;
  },

  updateStatus: async (id: string, status: ActivityStatus): Promise<ActivityRecord> => {
    const res = await apiClient.patch<ActivityRecord>(`/activities/${id}/status`, { status });
    return res.data;
  },

  complete: async (id: string, completionNotes?: string): Promise<ActivityRecord> => {
    const res = await apiClient.post<ActivityRecord>(`/activities/${id}/complete`, {
      completionNotes: completionNotes || undefined,
    });
    return res.data;
  },

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/activities/${id}`);
  },
};
