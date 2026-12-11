import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist/types/src/display/api';
import type { BlobHash } from '../types/campaign';
import { getBlob } from '../storage/blobStore';

// Configure bundled offline worker via Vite URL asset import (zero CDN).
if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();
}

const documentCache = new Map<BlobHash, Promise<PDFDocumentProxy>>();
const activeRenderTasks = new WeakMap<HTMLCanvasElement, RenderTask>();

/**
 * Clamps a requested 1-based PDF page number safely into [1, Math.max(1, pageCount)].
 */
export function clampPage(page: number, pageCount: number): number {
  const maxPage = Number.isFinite(pageCount) && pageCount >= 1 ? Math.floor(pageCount) : 1;
  if (!Number.isFinite(page)) return 1;
  return Math.min(maxPage, Math.max(1, Math.floor(page)));
}

/**
 * Loads and caches a PDFDocumentProxy by SHA-256 BlobHash so popped-out pages
 * share a single parsed document in memory.
 */
export function loadPdfDocument(hash: BlobHash): Promise<PDFDocumentProxy> {
  const cached = documentCache.get(hash);
  if (cached) return cached;

  const loading = getBlob(hash)
    .then(async (payload) => {
      if (!payload) {
        throw new Error(`PDF blob not found: ${hash}`);
      }
      const data = new Uint8Array(payload.bytes);
      const task = pdfjsLib.getDocument({ data });
      return await task.promise;
    })
    .catch((err) => {
      documentCache.delete(hash);
      throw err;
    });

  documentCache.set(hash, loading);
  return loading;
}

/**
 * Renders a PDF page into a target canvas, canceling any in-flight render task
 * on that canvas so rapid page flips never race or blank the canvas.
 */
export async function renderPdfPageToCanvas(
  hash: BlobHash,
  page: number,
  scale: number,
  canvas: HTMLCanvasElement,
  signal?: AbortSignal,
): Promise<void> {
  if (signal?.aborted) return;

  const previousTask = activeRenderTasks.get(canvas);
  if (previousTask) {
    previousTask.cancel();
    activeRenderTasks.delete(canvas);
  }

  const doc = await loadPdfDocument(hash);
  if (signal?.aborted) return;

  const safePage = clampPage(page, doc.numPages);
  const pdfPage = await doc.getPage(safePage);
  if (signal?.aborted) return;

  const safeScale = Number.isFinite(scale) && scale > 0 ? scale : 1.5;
  const viewport = pdfPage.getViewport({ scale: safeScale });
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));

  const renderTask = pdfPage.render({
    canvasContext: ctx,
    viewport,
    canvas,
  });
  activeRenderTasks.set(canvas, renderTask);

  const onAbort = () => {
    renderTask.cancel();
  };
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    await renderTask.promise;
  } catch (err) {
    if (
      signal?.aborted ||
      (err instanceof Error && err.name === 'RenderingCancelledException')
    ) {
      return;
    }
    throw err;
  } finally {
    signal?.removeEventListener('abort', onAbort);
    if (activeRenderTasks.get(canvas) === renderTask) {
      activeRenderTasks.delete(canvas);
    }
  }
}
