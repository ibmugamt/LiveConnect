import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { UPLOAD_DIR, MAX_UPLOAD_BYTES, config } from '../config';
import { validateGoogleFormUrl } from '../services/urlValidator';
import { generateQrDataUrl } from '../services/qr';
import { convertPptxToPdf } from '../services/conversion';
import {
  createSession,
  getSessionById,
  updateSessionPageCount,
  endSession,
  listSessions,
} from '../repositories/sessions';
import { Session } from '../types';

const router = Router();

function safeUnlink(filePath: string | null | undefined): void {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // Best-effort cleanup
  }
}

function isWithinDir(filePath: string, dirPath: string): boolean {
  const rel = path.relative(path.resolve(dirPath), path.resolve(filePath));
  return Boolean(rel) && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function verifyFileMagicBytes(filePath: string, fileType: 'pdf' | 'pptx'): boolean {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(8);
    const bytesRead = fs.readSync(fd, buf, 0, 8, 0);
    fs.closeSync(fd);
    if (bytesRead < 4) return false;

    if (fileType === 'pdf') {
      return buf.subarray(0, 5).toString('ascii') === '%PDF-';
    }
    // PPTX is an OpenXML ZIP package starting with PK\x03\x04 (or PK\x05\x06)
    return buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05);
  } catch {
    return false;
  }
}

function getUploadDir(): string {
  const dir = process.env.TEST_UPLOAD_DIR ?? UPLOAD_DIR;
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, getUploadDir()),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_UPLOAD_BYTES },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mime = file.mimetype;
    const isPdf = ext === '.pdf' && (mime === 'application/pdf' || mime === 'application/octet-stream');
    const isPptx =
      ext === '.pptx' &&
      (mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
        mime === 'application/zip' ||
        mime === 'application/octet-stream');

    if (isPdf || isPptx) cb(null, true);
    else cb(new Error('Only PDF and PPTX files are accepted.'));
  },
});

function handlePresentationUpload(req: Request, res: Response, next: NextFunction) {
  upload.single('presentation')(req, res, (err: unknown) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({
          error: {
            code: 'FILE_TOO_LARGE',
            message: `Presentation file exceeds the ${config.MAX_UPLOAD_MB} MB limit.`,
          },
        });
        return;
      }
      res.status(400).json({ error: { code: 'UPLOAD_ERROR', message: err.message } });
      return;
    }

    res.status(400).json({
      error: {
        code: 'INVALID_FILE_TYPE',
        message: err instanceof Error ? err.message : 'Invalid file upload.',
      },
    });
  });
}

const createSessionSchema = z.object({
  title: z.string().trim().min(1, 'Session title is required.').max(200, 'Session title is too long.'),
  googleFormUrl: z.string().trim().min(1, 'Google Form URL is required.'),
});

// POST /api/sessions
router.post('/', handlePresentationUpload, async (req: Request, res: Response, next: NextFunction) => {
  let convertedPdfPath: string | null = null;
  const uploadedPath = req.file?.path;

  try {
    if (!req.file) {
      res.status(400).json({ error: { code: 'MISSING_FILE', message: 'A PDF or PPTX file is required.' } });
      return;
    }

    const bodyParsed = createSessionSchema.safeParse(req.body);
    if (!bodyParsed.success) {
      safeUnlink(uploadedPath);
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: bodyParsed.error.issues[0].message } });
      return;
    }

    const { title, googleFormUrl } = bodyParsed.data;
    const urlCheck = validateGoogleFormUrl(googleFormUrl);
    if (!urlCheck.valid) {
      safeUnlink(uploadedPath);
      res.status(400).json({ error: { code: 'INVALID_URL', message: urlCheck.message } });
      return;
    }

    const originalExt = path.extname(req.file.originalname).toLowerCase();
    const fileType: 'pdf' | 'pptx' = originalExt === '.pptx' ? 'pptx' : 'pdf';

    if (!verifyFileMagicBytes(req.file.path, fileType)) {
      safeUnlink(uploadedPath);
      res.status(400).json({
        error: {
          code: 'INVALID_FILE_CONTENT',
          message: `The uploaded file does not appear to be a valid ${fileType.toUpperCase()} document.`,
        },
      });
      return;
    }

    let pdfFilePath = req.file.path;

    if (fileType === 'pptx') {
      try {
        pdfFilePath = await convertPptxToPdf(req.file.path, getUploadDir());
        convertedPdfPath = pdfFilePath;
      } catch (err) {
        safeUnlink(uploadedPath);
        res.status(422).json({
          error: {
            code: 'CONVERSION_FAILED',
            message: err instanceof Error ? err.message : 'PPTX conversion failed.',
          },
        });
        return;
      }
    }

    const qrDataUrl = await generateQrDataUrl(googleFormUrl);
    const sessionId = uuidv4();
    const now = new Date().toISOString();

    const session: Session = {
      id: sessionId,
      title,
      originalFileName: req.file.originalname,
      originalFileType: fileType,
      storedFilePath: req.file.path,
      pdfFilePath,
      pageCount: 0,
      googleFormUrl,
      createdAt: now,
      endedAt: null,
    };

    createSession(session);

    res.status(201).json({
      sessionId,
      title,
      pageCount: 0,
      formUrl: googleFormUrl,
      qrDataUrl,
      status: 'active',
    });
  } catch (err) {
    safeUnlink(uploadedPath);
    if (convertedPdfPath && convertedPdfPath !== uploadedPath) {
      safeUnlink(convertedPdfPath);
    }
    next(err);
  }
});

// GET /api/sessions
router.get('/', (_req: Request, res: Response) => {
  const sessions = listSessions().map((s) => ({
    id: s.id,
    title: s.title,
    originalFileName: s.originalFileName,
    originalFileType: s.originalFileType,
    pageCount: s.pageCount,
    googleFormUrl: s.googleFormUrl,
    createdAt: s.createdAt,
    endedAt: s.endedAt,
  }));
  res.json(sessions);
});

// GET /api/sessions/:sessionId
router.get('/:sessionId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const session = getSessionById(req.params.sessionId);
    if (!session) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Session not found.' } });
      return;
    }
    const qrDataUrl = await generateQrDataUrl(session.googleFormUrl);
    res.json({
      id: session.id,
      title: session.title,
      originalFileName: session.originalFileName,
      originalFileType: session.originalFileType,
      pageCount: session.pageCount,
      googleFormUrl: session.googleFormUrl,
      qrDataUrl,
      createdAt: session.createdAt,
      endedAt: session.endedAt,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/sessions/:sessionId/pagecount
router.patch('/:sessionId/pagecount', (req: Request, res: Response) => {
  const session = getSessionById(req.params.sessionId);
  if (!session) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Session not found.' } });
    return;
  }
  const { pageCount } = req.body ?? {};
  if (typeof pageCount !== 'number' || !Number.isInteger(pageCount) || pageCount < 1) {
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'pageCount must be a positive integer.' } });
    return;
  }
  updateSessionPageCount(req.params.sessionId, pageCount);
  res.json({ ok: true, pageCount });
});

// POST /api/sessions/:sessionId/end
router.post('/:sessionId/end', (req: Request, res: Response) => {
  const session = getSessionById(req.params.sessionId);
  if (!session) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Session not found.' } });
    return;
  }
  const endedAt = session.endedAt ?? new Date().toISOString();
  endSession(req.params.sessionId, endedAt);

  // Only delete files if the user explicitly requests cleanup (API_SPEC.md)
  const cleanup = req.body?.cleanup === true;
  if (cleanup) {
    const uploadDir = getUploadDir();
    if (isWithinDir(session.storedFilePath, uploadDir)) safeUnlink(session.storedFilePath);
    if (isWithinDir(session.pdfFilePath, uploadDir)) safeUnlink(session.pdfFilePath);
  }

  res.json({ ok: true, endedAt, cleanedUp: cleanup });
});

export default router;
