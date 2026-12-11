/** Shared browser file-reading and error-formatting helpers for control panels. */

export async function readFileAsBytes(file: File): Promise<Uint8Array> {
  const buffer =
    typeof file.arrayBuffer === 'function'
      ? await file.arrayBuffer()
      : await new Response(file).arrayBuffer();
  return new Uint8Array(buffer);
}

export function formatErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message;
  }
  return fallback;
}
