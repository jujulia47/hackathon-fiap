import { messages } from '@/messages/pt-BR';
import type { AuthMessageCode } from '../form-state';

/** Texts of a field's error codes, in order, for the error prop of the Design System fields. */
export function fieldErrorMessages(codes: readonly AuthMessageCode[] | undefined): string[] {
  return (codes ?? []).map((code) => messages.auth.errors[code]);
}
