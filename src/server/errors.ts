export class AppError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export function validationError(message = 'Invalid data.'): AppError {
  return new AppError('VALIDATION_ERROR', message, 422);
}

export function notFound(message = 'Not found.'): AppError {
  return new AppError('NOT_FOUND', message, 404);
}
