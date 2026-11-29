import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getSessionById } from '../repositories/sessions';
import { getQuestions, getQuestionCounts, updateQuestionStatus, getSyncState } from '../repositories/questions';
import { syncQuestions } from '../services/questionSync';

const router = Router({ mergeParams: true });

const statusValues = ['pending', 'approved', 'hidden', 'answered', 'all'] as const;

// GET /api/sessions/:sessionId/questions
router.get('/', (req: Request, res: Response) => {
  const session = getSessionById(req.params.sessionId);
  if (!session) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Session not found.' } });
    return;
  }

  const statusParam = (req.query.status as string) || 'all';
  if (!statusValues.includes(statusParam as typeof statusValues[number])) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: `status must be one of: ${statusValues.join(', ')}`,
      },
    });
    return;
  }

  let sinceParam: string | undefined;
  if (typeof req.query.since === 'string' && req.query.since.trim()) {
    const parsedSince = new Date(req.query.since);
    if (Number.isNaN(parsedSince.getTime())) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'since must be a valid ISO timestamp.' },
      });
      return;
    }
    sinceParam = parsedSince.toISOString();
  }

  const questions = getQuestions(req.params.sessionId, statusParam, sinceParam);
  const counts = getQuestionCounts(req.params.sessionId);
  const syncState = getSyncState(req.params.sessionId);

  res.json({ questions, counts, syncState: syncState ?? null });
});

// POST /api/sessions/:sessionId/questions/sync
router.post('/sync', async (req: Request, res: Response) => {
  const session = getSessionById(req.params.sessionId);
  if (!session) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Session not found.' } });
    return;
  }

  try {
    const result = await syncQuestions(req.params.sessionId);
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Sync failed.';
    res.status(502).json({ error: { code: 'SYNC_FAILED', message: msg } });
  }
});

const patchSchema = z.object({
  status: z.enum(['pending', 'approved', 'hidden', 'answered']),
});

// PATCH /api/sessions/:sessionId/questions/:questionId
router.patch('/:questionId', (req: Request, res: Response) => {
  const session = getSessionById(req.params.sessionId);
  if (!session) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Session not found.' } });
    return;
  }

  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0].message } });
    return;
  }

  const updated = updateQuestionStatus(req.params.questionId, req.params.sessionId, parsed.data.status);
  if (!updated) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Question not found.' } });
    return;
  }
  res.json(updated);
});

export default router;
