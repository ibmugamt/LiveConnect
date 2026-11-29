import React from 'react';

interface Props {
  label: string;
  id: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  required?: boolean;
}

export function Field({ label, id, error, hint, children, required }: Props) {
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span style={{ color: 'var(--error)', marginLeft: 2 }}>*</span>}
      </label>
      {children}
      {hint && !error && <span className="field-hint">{hint}</span>}
      {error && <span className="field-error" role="alert">{error}</span>}
    </div>
  );
}

