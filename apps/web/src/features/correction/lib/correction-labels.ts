import { correctionSplit, type CorrectionPreview, type CorrectionResult } from '@hackathon/core';
import { clockLabel } from '@/features/confirmations/lib/confirmation-labels';
import { messages } from '@/messages/pt-BR';

const text = messages.correction;

/**
 * What the correction does, in plain words, before the guardian confirms: "Os 10 cristais saem do
 * saldo de Luísa. …", or "Luísa já usou parte dos cristais. 4 saem do saldo e 6 ficam como ajuste da
 * família. …". Without the preview (it failed), a general sentence.
 */
export function correctionPreviewText(preview: CorrectionPreview | undefined, child: string): string {
  if (!preview) return text.preview.unknown(child);
  const { reversed, fromBalance, absorbed } = correctionSplit(preview.credit, preview.balance);
  if (reversed === 0) return text.preview.noCrystals(child);
  if (absorbed === 0) return text.preview.whole(reversed, child);
  if (fromBalance === 0) return text.preview.allSpent(reversed, child);
  return text.preview.partial(fromBalance, absorbed, child);
}

/** The Toast after the correction, with what really happened (the database's numbers). */
export function correctionResultText(result: CorrectionResult, title: string, child: string, timeZone: string): string {
  if (result.kind === 'already_corrected') {
    const detail = result.detail;
    return detail?.correctedByName ? text.alreadyBy(detail.correctedByName, clockLabel(detail.correctedAt, timeZone)) : text.alreadyCorrected;
  }
  if (result.reversed === 0) return text.done.noCrystals(title, child);
  if (result.absorbed === 0) return text.done.whole(title, child, result.reversed);
  return text.done.partial(title, child, result.fromBalance, result.absorbed);
}
