import { AppError } from '../utils/errors.js';

export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(new AppError(details[0]?.message || 'Invalid request payload', 400, 'VALIDATION_ERROR', details));
  }
  req.body = result.data;
  return next();
};
