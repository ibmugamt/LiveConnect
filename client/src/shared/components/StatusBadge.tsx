import React from 'react';
import { QuestionStatus } from '../types';

export function StatusBadge({ status }: { status: QuestionStatus }) {
  const labels: Record<QuestionStatus, string> = {
    pending: 'Pending',
    approved: 'Approved',
    hidden: 'Hidden',
    answered: 'Answered',
  };
  return <span className={`badge badge-${status}`}>{labels[status]}</span>;
}

