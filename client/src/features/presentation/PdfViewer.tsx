import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjs from 'pdfjs-dist';

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface Props {
  pdfUrl: string;
  page: number;
  onPageCount: (count: number) => void;
  onError: (msg: string) => void;
}

export function PdfViewer({ pdfUrl, page, onPageCount, onError }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<pdfjs.RenderTask | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjs.PDFDocumentProxy | null>(null);
  const [loading, setLoading] = useState(true);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 900,
    height: 600,
  });

  // Load PDF document once per URL
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setPdfDoc(null);

    const task = pdfjs.getDocument(pdfUrl);
    task.promise
      .then((pdf) => {
        if (cancelled) {
          pdf.destroy();
          return;
        }
        setPdfDoc(pdf);
        onPageCount(pdf.numPages);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoading(false);
          onError(err?.message ?? 'Failed to load PDF document.');
        }
      });

    return () => {
      cancelled = true;
      task.destroy();
    };
  }, [pdfUrl, onPageCount, onError]);

  // Observe container dimensions to fit slides cleanly without distortion
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const renderPage = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!pdfDoc || !canvas) return;
    const safePage = Math.max(1, Math.min(page, pdfDoc.numPages));

    renderTaskRef.current?.cancel();
    setLoading(true);

    try {
      const pg = await pdfDoc.getPage(safePage);
      const baseVP = pg.getViewport({ scale: 1 });

      // Fit inside available container width and height while preserving aspect ratio
      const scaleW = Math.max(containerSize.width - 16, 200) / baseVP.width;
      const scaleH = Math.max(containerSize.height - 16, 200) / baseVP.height;
      const cssScale = Math.min(scaleW, scaleH);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      const cssWidth = Math.floor(baseVP.width * cssScale);
      const cssHeight = Math.floor(baseVP.height * cssScale);
      const vp = pg.getViewport({ scale: cssScale * dpr });

      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const task = pg.render({ canvasContext: ctx, viewport: vp });
      renderTaskRef.current = task;
      await task.promise;
      setLoading(false);
    } catch (err: unknown) {
      if ((err as { name?: string })?.name !== 'RenderingCancelledException') {
        setLoading(false);
        onError('Failed to render slide.');
      }
    }
  }, [pdfDoc, page, containerSize.width, containerSize.height, onError]);

  useEffect(() => {
    renderPage();
    return () => {
      renderTaskRef.current?.cancel();
    };
  }, [renderPage]);

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {loading && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(255,255,255,0.65)',
            zIndex: 1,
          }}
        >
          <span className="spinner" style={{ width: 28, height: 28 }} />
        </div>
      )}
      <canvas
        ref={canvasRef}
        style={{
          background: '#fff',
          boxShadow: '0 2px 12px rgba(0,0,0,0.08)',
          borderRadius: 2,
          display: 'block',
        }}
        aria-label={`Slide ${page}`}
      />
    </div>
  );
}
