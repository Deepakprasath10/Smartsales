import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Mail,
  Phone,
} from 'lucide-react';
import { extractApiError } from '../../services/api';
import {
  activityService,
  formatActivityTypeLabel,
  localDateTimeInputToUtcIso,
} from '../../services/activityService';
import type {
  ActivityPriority,
  ActivityType,
  LogRelatedActivityRequest,
  RelatedActivityItem,
} from '../../types/accountContact';
import { ACTIVITY_PRIORITIES, ACTIVITY_TYPES } from '../../types/activity';
import { Button } from '../ui/Button';
import { Card, CardContent, CardHeader } from '../ui/Card';
import { SelectInput, TextInput } from '../ui/FormField';
import { StatusBadge } from '../ui/StatusBadge';

const typeIcons: Record<ActivityType, typeof CheckSquare> = {
  Task: CheckSquare,
  PhoneCall: Phone,
  Email: Mail,
  Appointment: Calendar,
};

function isItemOverdue(act: RelatedActivityItem): boolean {
  if (!act.dueDate) return false;
  if (act.status !== 'Open' && act.status !== 'InProgress') return false;
  return new Date(act.dueDate).getTime() < Date.now();
}

export function RelatedActivitySection({
  activities,
  onLogActivity,
  subtitle = 'Timeline of tasks, phone calls, appointments, and emails',
}: {
  activities: RelatedActivityItem[];
  onLogActivity: (payload: LogRelatedActivityRequest) => Promise<void>;
  subtitle?: string;
}) {
  const [items, setItems] = useState<RelatedActivityItem[]>(activities);
  const [activityType, setActivityType] = useState<ActivityType>('Task');
  const [priority, setPriority] = useState<ActivityPriority>('Normal');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [dueDateLocal, setDueDateLocal] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setItems(activities);
  }, [activities]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    setError(null);
    setSubmitting(true);
    try {
      await onLogActivity({
        activityType,
        priority,
        subject: subject.trim(),
        description: description.trim() || null,
        dueDate: localDateTimeInputToUtcIso(dueDateLocal),
      });
      setSubject('');
      setDescription('');
      setDueDateLocal('');
      setPriority('Normal');
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkCompleted = async (act: RelatedActivityItem) => {
    setCompletingId(act.activityId);
    setError(null);
    try {
      const updated = await activityService.complete(act.activityId);
      setItems((prev) =>
        prev.map((item) =>
          item.activityId === act.activityId
            ? {
                ...item,
                status: updated.status,
                completedAt: updated.completedAt,
                description: updated.description,
              }
            : item
        )
      );
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setCompletingId(null);
    }
  };

  return (
    <Card>
      <CardHeader title={`Activity History (${items.length})`} subtitle={subtitle} />
      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit} className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2.5">
          {error && <div className="text-xs text-rose-600">{error}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
            <SelectInput
              value={activityType}
              onChange={(e) => setActivityType(e.target.value as ActivityType)}
              className="py-1.5 text-xs"
            >
              {ACTIVITY_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </SelectInput>
            <SelectInput
              value={priority}
              onChange={(e) => setPriority(e.target.value as ActivityPriority)}
              className="py-1.5 text-xs"
            >
              {ACTIVITY_PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {p} Priority
                </option>
              ))}
            </SelectInput>
            <TextInput
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Subject (e.g. Follow-up call on proposal)"
              className="sm:col-span-2 py-1.5 text-xs"
            />
            <TextInput
              type="datetime-local"
              value={dueDateLocal}
              onChange={(e) => setDueDateLocal(e.target.value)}
              className="sm:col-span-2 py-1.5 text-xs"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <TextInput
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional activity notes..."
              className="flex-1 py-1.5 text-xs"
            />
            <Button type="submit" size="sm" disabled={submitting}>
              {submitting ? 'Logging...' : 'Log Activity'}
            </Button>
          </div>
        </form>

        {items.length === 0 ? (
          <div className="text-xs text-slate-400 text-center py-6">No activities recorded yet.</div>
        ) : (
          <div className="space-y-2.5">
            {items.map((act) => {
              const Icon = typeIcons[act.activityType] ?? CheckSquare;
              const overdue = isItemOverdue(act);
              const isActive = act.status === 'Open' || act.status === 'InProgress';

              return (
                <div
                  key={act.activityId}
                  className={`p-3 rounded-md border flex items-start gap-3 ${
                    overdue ? 'border-rose-200 bg-rose-50/40' : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="p-1.5 rounded bg-slate-100 text-slate-600 mt-0.5 shrink-0">
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900">{act.subject}</span>
                        <StatusBadge status={act.status} />
                        {act.priority && <StatusBadge status={act.priority} />}
                        {overdue && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-100 text-rose-700 border border-rose-200">
                            <AlertTriangle className="h-3 w-3" /> Overdue
                          </span>
                        )}
                        <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          {formatActivityTypeLabel(act.activityType)} &bull; {act.regardingEntityType}
                        </span>
                      </div>

                      {isActive && (
                        <button
                          type="button"
                          disabled={completingId === act.activityId}
                          onClick={() => void handleMarkCompleted(act)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 px-2 py-1 rounded hover:bg-emerald-50 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {completingId === act.activityId ? 'Saving...' : 'Complete'}
                        </button>
                      )}
                    </div>

                    {act.description && (
                      <p className="text-xs text-slate-600 mt-1 whitespace-pre-line">{act.description}</p>
                    )}

                    <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-500 flex-wrap">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> Created: {new Date(act.createdAt).toLocaleString()}
                      </span>
                      {act.dueDate && (
                        <span className={overdue ? 'text-rose-700 font-medium' : ''}>
                          Due: {new Date(act.dueDate).toLocaleString()}
                        </span>
                      )}
                      {act.completedAt && (
                        <span className="text-emerald-700">
                          Completed: {new Date(act.completedAt).toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
