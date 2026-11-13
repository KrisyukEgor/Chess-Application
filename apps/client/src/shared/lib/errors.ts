import { ApiError } from '@/shared/api';
import { ru } from '@/shared/i18n';

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }

  return ru.common.unknownError;
}
