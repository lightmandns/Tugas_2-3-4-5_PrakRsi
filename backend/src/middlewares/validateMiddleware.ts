import { Request, Response, NextFunction } from 'express';
import { AnyZodObject, ZodError } from 'zod';
import { ValidationError } from '../errors/ValidationError';

export const validate = (schema: AnyZodObject) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validData = await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      });

      if (validData.body) {
        req.body = validData.body;
      }
      if (validData.query) {
        (req as any).validatedQuery = validData.query;
      }
      if (validData.params) {
        (req as any).validatedParams = validData.params;
      }

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const formattedErrors = error.errors.map((err) => {
          if (err.code === 'unrecognized_keys' && 'keys' in err && Array.isArray(err.keys)) {
            return {
              field: err.keys.join(', '),
              message: `Parameter tidak dikenal: ${err.keys.join(', ')}`,
            };
          }
          const lastPath = err.path.length > 0 ? err.path[err.path.length - 1].toString() : 'request';
          return {
            field: lastPath,
            message: err.message,
          };
        });

        next(new ValidationError(formattedErrors));
      } else {
        next(error);
      }
    }
  };
};
