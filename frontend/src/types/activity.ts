import type { PagedResult } from './lead';
import type {
  ActivityPriority,
  ActivityStatus,
  ActivityType,
  RegardingEntityType,
} from './accountContact';

export const ACTIVITY_TYPES: { value: ActivityType; label: string }[] = [
  { value: 'Task', label: 'Task' },
  { value: 'PhoneCall', label: 'Phone Call' },
  { value: 'Appointment', label: 'Appointment' },
  { value: 'Email', label: 'Email' },
];

export const ACTIVITY_STATUSES: { value: ActivityStatus; label: string }[] = [
  { value: 'Open', label: 'Open' },
  { value: 'InProgress', label: 'In Progress' },
  { value: 'Completed', label: 'Completed' },
  { value: 'Cancelled', label: 'Cancelled' },
];

export const ACTIVITY_PRIORITIES: ActivityPriority[] = ['Low', 'Normal', 'High'];

export const ACTIVITY_REGARDING_TYPES: RegardingEntityType[] = [
  'Lead',
  'Account',
  'Contact',
  'Opportunity',
];

export interface ActivityRecord {
  activityId: string;
  subject: string;
  activityType: ActivityType;
  description?: string | null;
  dueDate?: string | null;
  completedAt?: string | null;
  priority: ActivityPriority;
  status: ActivityStatus;
  isOverdue: boolean;
  regardingEntityType: RegardingEntityType;
  regardingEntityId: string;
  regardingEntityName: string;
  createdAt: string;
  modifiedAt: string;
}

export interface ActivityOverview {
  totalActivities: number;
  openCount: number;
  inProgressCount: number;
  completedCount: number;
  cancelledCount: number;
  overdueCount: number;
  upcomingCount: number;
  overdueActivities: ActivityRecord[];
  upcomingActivities: ActivityRecord[];
  recentHistory: ActivityRecord[];
}

export interface RegardingRecordOption {
  id: string;
  label: string;
  secondaryText?: string | null;
}

export type ActivityScheduleBucket = 'all' | 'overdue' | 'upcoming' | 'active' | 'noduedate' | 'history';

export interface SaveActivityRequest {
  subject: string;
  activityType: ActivityType;
  description?: string | null;
  dueDate?: string | null;
  priority: ActivityPriority;
  status: ActivityStatus;
  regardingEntityType: RegardingEntityType;
  regardingEntityId: string;
}

export type PagedActivities = PagedResult<ActivityRecord>;
