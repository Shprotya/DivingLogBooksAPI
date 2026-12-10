import { NextFunction, Request, Response } from 'express';
import { AppError, ValidationError } from '../utils/apperrors';

//error handler takes in 4 parameters
export const errorHandler = (err: Error, _req: Request, res: Response, _next: NextFunction): void => {
    console.error(`${err.name}: ${err.message}`);

    if (err instanceof ValidationError) {
        res.status(400).json({
            success: false,
            message: err.message,
            errors: err.details,
        });
        return;
    }

    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            error: err.name,
            message: err.message,
        });
        return;
    }

    // Anything else is a bug or an outage: don't leak the details to the client
    res.status(500).json({
        error: 'InternalServerError',
        message: 'Server error',
    });
};
