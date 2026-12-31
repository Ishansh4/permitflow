import { useState } from 'react';
import type { Meta, PermitInput } from '../types';
import { WORK_TYPE_LABEL, titleCase } from '../labels';

const today = () => new Date().toISOString().slice(0, 10);

const EMPTY: PermitInput = {
  title: '',
  description: '',
  location: '',
  workType: 'GENERAL',
  riskLevel: 'LOW',
  requestedBy: '',
  startDate: today(),
  endDate: today(),
};

export function PermitForm({
  meta,
  initial,
  submitting,
  error,
  onSubmit,
  onCancel,
}: {
  meta: Meta;
  initial?: PermitInput;
  submitting: boolean;
  error: string | null;
  onSubmit: (input: PermitInput) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<PermitInput>(initial ?? EMPTY);

  const set = <K extends keyof PermitInput>(key: K, value: PermitInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(form);
      }}
    >
      <label className="field">
        <span>Title</span>
        <input
          value={form.title}
          maxLength={120}
          required
          onChange={(e) => set('title', e.target.value)}
          placeholder="e.g. Replace isolator on Feeder 3"
        />
      </label>

      <label className="field">
        <span>Description</span>
        <textarea
          value={form.description}
          rows={3}
          onChange={(e) => set('description', e.target.value)}
          placeholder="What is the job, and what makes it hazardous?"
        />
      </label>

      <div className="field-row">
        <label className="field">
          <span>Location</span>
          <input
            value={form.location}
            required
            onChange={(e) => set('location', e.target.value)}
            placeholder="e.g. Substation B — Bay 3"
          />
        </label>
        <label className="field">
          <span>Requested by</span>
          <input
            value={form.requestedBy}
            required
            onChange={(e) => set('requestedBy', e.target.value)}
            placeholder="Your name"
          />
        </label>
      </div>

      <div className="field-row">
        <label className="field">
          <span>Work type</span>
          <select value={form.workType} onChange={(e) => set('workType', e.target.value as PermitInput['workType'])}>
            {meta.workTypes.map((w) => (
              <option key={w} value={w}>
                {WORK_TYPE_LABEL[w]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Risk level</span>
          <select value={form.riskLevel} onChange={(e) => set('riskLevel', e.target.value as PermitInput['riskLevel'])}>
            {meta.riskLevels.map((r) => (
              <option key={r} value={r}>
                {titleCase(r)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="field-row">
        <label className="field">
          <span>Start date</span>
          <input type="date" value={form.startDate} required onChange={(e) => set('startDate', e.target.value)} />
        </label>
        <label className="field">
          <span>End date</span>
          <input type="date" value={form.endDate} required onChange={(e) => set('endDate', e.target.value)} />
        </label>
      </div>

      {error && <p className="form__error">{error}</p>}

      <div className="form__actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel} disabled={submitting}>
          Cancel
        </button>
        <button type="submit" className="btn btn--primary" disabled={submitting}>
          {submitting ? 'Saving…' : initial ? 'Save changes' : 'Create draft'}
        </button>
      </div>
    </form>
  );
}
