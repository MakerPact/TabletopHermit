import type {
  AudioClip,
  DiceRollEntry,
  FateCheckResult,
  JournalEntry,
} from '../types/campaign';

function formatClipDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatRollForJournal(entry: DiceRollEntry): string {
  const labelPrefix = entry.label ? `${entry.label}: ` : '';
  return `> **Dice:** ${labelPrefix}\`${entry.notation}\` = **${entry.total}**`;
}

export function formatFateForJournal(question: string, result: FateCheckResult): string {
  const q = question.trim() ? `"${question.trim()}" → ` : '';
  const outcomeLabel = result.outcome.replace(/-/g, ' ');
  const eventNote = result.randomEvent ? ' ⚡ Random Event!' : '';
  return `> **Fate:** ${q}**${outcomeLabel}** (d100=${result.roll}, CF ${result.chaosFactor})${eventNote}`;
}

export function formatMeaningForJournal(
  tableA: string,
  tableB: string,
  combined: string,
  rolls: [number, number],
): string {
  return `> **Meaning (${tableA} + ${tableB}):** ${combined} (\`[${rolls[0]}, ${rolls[1]}]\`)`;
}

export function formatCombinerForJournal(
  templateName: string,
  combined: string,
  parts: Array<{ roll: number; value: string }>,
): string {
  const breakdown = parts.map((p) => `\`[${p.roll}: ${p.value}]\``).join(' + ');
  return `**${templateName}:** ${combined} (${breakdown})`;
}

export function formatGeneratorForJournal(kind: string, summary: string): string {
  return `> **${kind}:** ${summary}`;
}

/**
 * Exports all journal entries as a clean UTF-8 Markdown chronicle,
 * including attached voice clip metadata if present.
 */
export function exportJournalMarkdown(
  campaignName: string,
  entries: readonly JournalEntry[],
  audioClips: readonly AudioClip[] = [],
): string {
  const safeName = campaignName.trim() || 'Untitled Campaign';
  const clipsById = new Map(audioClips.map((c) => [c.id, c]));
  const lines: string[] = [`# ${safeName}`, ''];

  if (entries.length === 0) {
    lines.push('_No journal scenes recorded yet._', '');
    return lines.join('\n');
  }

  const ordered = [...entries].sort(
    (a, b) => a.sceneNumber - b.sceneNumber || a.timestamp - b.timestamp,
  );

  for (const entry of ordered) {
    const title = entry.title.trim() || `Scene ${entry.sceneNumber}`;
    lines.push(`## Scene ${entry.sceneNumber} — ${title}`);
    if (entry.tags.length > 0) {
      lines.push(`_Tags: ${entry.tags.join(', ')}_`);
    }
    lines.push('');
    if (entry.body.trim()) {
      lines.push(entry.body.trim());
      lines.push('');
    }
    if (entry.audioClipIds.length > 0) {
      const clipLines: string[] = [];
      for (const cid of entry.audioClipIds) {
        const clip = clipsById.get(cid);
        if (clip) {
          clipLines.push(`- 🎙️ ${clip.title} (${formatClipDuration(clip.durationMs)})`);
        }
      }
      if (clipLines.length > 0) {
        lines.push('### Voice Notes', ...clipLines, '');
      }
    }
  }

  return lines.join('\n');
}

/**
 * Exports all journal entries as plain UTF-8 text.
 */
export function exportJournalPlainText(
  campaignName: string,
  entries: readonly JournalEntry[],
): string {
  const safeName = campaignName.trim() || 'Untitled Campaign';
  const lines: string[] = [safeName, '='.repeat(safeName.length), ''];

  if (entries.length === 0) {
    lines.push('No journal scenes recorded yet.', '');
    return lines.join('\n');
  }

  const ordered = [...entries].sort(
    (a, b) => a.sceneNumber - b.sceneNumber || a.timestamp - b.timestamp,
  );

  for (const entry of ordered) {
    const title = entry.title.trim() || `Scene ${entry.sceneNumber}`;
    lines.push(`Scene ${entry.sceneNumber} - ${title}`);
    if (entry.tags.length > 0) {
      lines.push(`Tags: ${entry.tags.join(', ')}`);
    }
    lines.push('');
    if (entry.body.trim()) {
      lines.push(entry.body.trim());
      lines.push('');
    }
    lines.push('---', '');
  }

  return lines.join('\n');
}
