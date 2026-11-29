import React from 'react';
import { Button } from '../../shared/components/Button';

interface Props {
  currentPage: number;
  totalPages: number;
  onPrev: () => void;
  onNext: () => void;
  isFinalSlide: boolean;
  onOpenQA: () => void;
}

export function SlideControls({ currentPage, totalPages, onPrev, onNext, isFinalSlide, onOpenQA }: Props) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '10px 16px',
      background: 'var(--surface)',
      borderTop: '1px solid var(--border)',
      gap: 12,
      flexWrap: 'wrap',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Button
          variant="secondary"
          size="sm"
          onClick={onPrev}
          disabled={currentPage <= 1}
          aria-label="Previous slide"
        >
          ← Prev
        </Button>
        <span style={{ fontSize: 13, color: 'var(--text-secondary)', minWidth: 80, textAlign: 'center' }}>
          {totalPages > 0 ? `${currentPage} / ${totalPages}` : '…'}
        </span>
        <Button
          variant="secondary"
          size="sm"
          onClick={onNext}
          disabled={currentPage >= totalPages}
          aria-label="Next slide"
        >
          Next →
        </Button>
      </div>

      {isFinalSlide && (
        <Button
          variant="primary"
          size="sm"
          onClick={onOpenQA}
        >
          Open Q&amp;A
        </Button>
      )}
    </div>
  );
}

