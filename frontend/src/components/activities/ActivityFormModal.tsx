import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { extractApiError } from '../../services/api';
import {
  activityService,
  localDateTimeInputToUtcIso,
  utcIsoToLocalDateTimeInput,
} from '../../services/activityService';
import type {
  ActivityPriority,
  ActivityStatus,
  ActivityType,
  RegardingEntityType,
} from '../../types/accountContact';
import {
  ACTIVITY_PRIORITIES,
  ACTIVITY_REGARDING_TYPES,
  ACTIVITY_STATUSES,
  ACTIVITY_TYPES,
  type ActivityRecord,
  type RegardingRecordOption,
} from '../../types/activity';
import { Button } from '../ui/Button';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../ui/FormField';
import { ErrorState } from '../ui/States';

export function ActivityFormModal({
  open,
  activity,
  defaultRegardingType,
  defaultRegardingId,
  onClose,
  onSaved,
}: {
  open: boolean;
  activity?: ActivityRecord | null;
  defaultRegardingType?: RegardingEntityType;
  defaultRegardingId?: string;
  onClose: () => void;
  onSaved: (saved: ActivityRecord, isEdit: boolean) => void;
}) {
  const isEdit = Boolean(activity);

  const [subject, setSubject] = useState('');
  const [activityType, setActivityType] = useState<ActivityType>('Task');
  const [status, setStatus] = useState<ActivityStatus>('Open');
  const [priority, setPriority] = useState<ActivityPriority>('Normal');
  const [dueDateLocal, setDueDateLocal] = useState('');
  const [regardingEntityType, setRegardingEntityType] = useState<RegardingEntityType>('Account');
  const [regardingEntityId, setRegardingEntityId] = useState('');
  const [description, setDescription] = useState('');

  const [regardingOptions, setRegardingOptions] = useState<RegardingRecordOption[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFieldErrors({});
    setSubmitError(null);

    if (activity) {
      setSubject(activity.subject);
      setActivityType(activity.activityType);
      setStatus(activity.status);
      setPriority(activity.priority);
      setDueDateLocal(utcIsoToLocalDateTimeInput(activity.dueDate));
      setRegardingEntityType(activity.regardingEntityType);
      setRegardingEntityId(activity.regardingEntityId);
      setDescription(activity.description ?? '');
    } else {
      setSubject('');
      setActivityType('Task');
      setStatus('Open');
      setPriority('Normal');
      setDueDateLocal('');
      setRegardingEntityType(defaultRegardingType ?? 'Account');
      setRegardingEntityId(defaultRegardingId ?? '');
      setDescription('');
    }
  }, [open, activity, defaultRegardingType, defaultRegardingId]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingOptions(true);
    activityService
      .regardingOptions(regardingEntityType)
      .then((options) => {
        if (cancelled) return;
        setRegardingOptions(options);
        if (options.length > 0 && !options.some((o) => o.id === regardingEntityId)) {
          setRegardingEntityId(options[0].id);
        }
      })
      .catch(() => {
        if (!cancelled) setRegardingOptions([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingOptions(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, regardingEntityType, regardingEntityId]);

  if (!open) return null;

  const handleRegardingTypeChange = (nextType: RegardingEntityType) => {
    setRegardingEntityType(nextType);
    setRegardingEntityId('');
  };

  const validate = () => {
    const errors: Record<string, string> = {};
    if (!subject.trim()) errors.subject = 'Subject is required.';
    if (!regardingEntityId) errors.regardingEntityId = `Please choose a ${regardingEntityType} record.`;
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    setSaving(true);
    try {
      const payload = {
        subject: subject.trim(),
        activityType,
        status,
        priority,
        dueDate: localDateTimeInputToUtcIso(dueDateLocal),
        regardingEntityType,
        regardingEntityId,
        description: description.trim() || null,
      };

      const saved = activity
        ? await activityService.update(activity.activityId, payload)
        : await activityService.create(payload);

      onSaved(saved, isEdit);
      onClose();
    } catch (err) {
      setSubmitError(extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {isEdit ? 'Edit Activity' : 'New Activity'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Schedule a task, phone call, appointment, or email linked to a CRM record. Due times are saved in UTC and shown in local time.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {submitError && <ErrorState title="Could not save activity" message={submitError} />}

          <FormField label="Subject" htmlFor="act-subject" required error={fieldErrors.subject}>
            <TextInput
              id="act-subject"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Follow up on enterprise proposal pricing"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Activity Type" htmlFor="act-type" required>
              <SelectInput
                id="act-type"
                value={activityType}
                onChange={(e) => setActivityType(e.target.value as ActivityType)}
              >
                {ACTIVITY_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Priority" htmlFor="act-priority" required>
              <SelectInput
                id="act-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as ActivityPriority)}
              >
                {ACTIVITY_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Status" htmlFor="act-status" required>
              <SelectInput
                id="act-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ActivityStatus)}
              >
                {ACTIVITY_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </SelectInput>
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField label="Related Record Type" htmlFor="act-reg-type" required>
              <SelectInput
                id="act-reg-type"
                value={regardingEntityType}
                onChange={(e) => handleRegardingTypeChange(e.target.value as RegardingEntityType)}
              >
                {ACTIVITY_REGARDING_TYPES.map((rt) => (
                  <option key={rt} value={rt}>
                    {rt}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <div className="sm:col-span-2">
              <FormField
                label={`Related ${regardingEntityType}`}
                htmlFor="act-reg-id"
                required
                error={fieldErrors.regardingEntityId}
              >
                <SelectInput
                  id="act-reg-id"
                  required
                  disabled={loadingOptions || regardingOptions.length === 0}
                  value={regardingEntityId}
                  onChange={(e) => setRegardingEntityId(e.target.value)}
                >
                  {loadingOptions ? (
                    <option value="">Loading {regardingEntityType.toLowerCase()} records...</option>
                  ) : regardingOptions.length === 0 ? (
                    <option value="">No {regardingEntityType.toLowerCase()} records available</option>
                  ) : (
                    regardingOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}{opt.secondaryText ? ` — ${opt.secondaryText}` : ''}
                      </option>
                    ))
                  )}
                </SelectInput>
              </FormField>
            </div>
          </div>

          <FormField
            label="Due Date & Time (Local Time)"
            htmlFor="act-due"
            hint="Leave blank for unscheduled tasks. Stored as UTC in PostgreSQL."
          >
            <TextInput
              id="act-due"
              type="datetime-local"
              value={dueDateLocal}
              onChange={(e) => setDueDateLocal(e.target.value)}
            />
          </FormField>

          <FormField label="Description" htmlFor="act-desc">
            <TextAreaInput
              id="act-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Agenda, call talking points, preparation checklist, or meeting notes..."
            />
          </FormField>

          <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-200">
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Save Activity' : 'Create Activity'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
