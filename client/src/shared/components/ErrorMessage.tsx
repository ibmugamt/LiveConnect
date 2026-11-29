import React from 'react';

interface Props {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorMessage({ title = 'Something went wrong', message, onRetry }: Props) {
  return (
    <div className="card" style={{ borderColor: 'var(--error)', background: '#FFF5F5' }}>
      <strong style={{ color: 'var(--error)' }}>{title}</strong>
      <p className="text-sm mt-1" style={{ color: 'var(--text)' }}>{message}</p>
      {onRetry && (
        <button
          className="btn btn-secondary btn-sm mt-2"
          onClick={onRetry}
        >
          Try again
        </button>
      )}
    </div>
  );
}

