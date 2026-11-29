import React from 'react';
import { Button } from '../../shared/components/Button';
import { StatusBadge } from '../../shared/components/StatusBadge';
import { Question, QuestionStatus } from '../../shared/types';

interface Props {
  question: Question;
  updating: boolean;
  publicMode?: boolean;
  onModerate: (id: string, status: QuestionStatus) => void;
}

function formatLocalTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function QuestionCard({ question: q, updating, publicMode = false, onModerate }: Props) {
  return (
    <article
      className="card"
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: publicMode ? 14 : 10,
        padding: publicMode ? '24px 28px' : '18px 20px',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <p
          style={{
            fontSize: publicMode ? 21 : 15,
            fontWeight: publicMode ? 500 : 400,
            lineHeight: 1.55,
            color: 'var(--text)',
            flex: 1,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
          }}
        >
          {q.questionText}
        </p>
        {!publicMode && <StatusBadge status={q.status} />}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 12, fontSize: publicMode ? 13 : 12, color: 'var(--text-secondary)' }}>
          {q.attendeeName && <span>{q.attendeeName}</span>}
          {q.submittedAt && <span>{formatLocalTime(q.submittedAt)}</span>}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {publicMode ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onModerate(q.id, 'answered')}
              disabled={updating}
            >
              Mark answered
            </Button>
          ) : (
            <>
              {q.status !== 'approved' && (
                <Button size="sm" variant="primary" onClick={() => onModerate(q.id, 'approved')} disabled={updating}>
                  Approve
                </Button>
              )}
              {q.status === 'approved' && (
                <Button size="sm" variant="secondary" onClick={() => onModerate(q.id, 'answered')} disabled={updating}>
                  Mark answered
                </Button>
              )}
              {q.status !== 'hidden' && (
                <Button size="sm" variant="secondary" onClick={() => onModerate(q.id, 'hidden')} disabled={updating}>
                  Hide
                </Button>
              )}
              {(q.status === 'hidden' || q.status === 'answered') && (
                <Button size="sm" variant="secondary" onClick={() => onModerate(q.id, 'pending')} disabled={updating}>
                  Move to pending
                </Button>
              )}
            </>
          )}
        </div>
      </div>
    </article>
  );
}

