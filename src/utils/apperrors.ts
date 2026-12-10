// ValidationError        -> 400
// UnauthorizedError      -> 401
// ForbiddenError         -> 403
// NotFoundError          -> 404
// ConflictError          -> 409
// UserAlreadyExistsError -> 409

export class AppError extends Error {
    statusCode: number;

    constructor(message: string, statusCode: number) {
        super(message);
        this.statusCode = statusCode;
        // Gives e.g. "NotFoundError", which is sent to the client as `error`
        this.name = this.constructor.name;
    }
}

export class ValidationError extends AppError {
    // details holds the list of Zod issues, so the client can show each one under its field
    constructor(message: string, public details?: unknown) {
        super(message, 400);
    }
}

export class UnauthorizedError extends AppError {
    constructor(message = 'Invalid credentials') {
        super(message, 401);
    }
}

export class ForbiddenError extends AppError {
    constructor(message = 'You do not have permission to do this') {
        super(message, 403);
    }
}

export class NotFoundError extends AppError {
    constructor(resource: string) {
        super(`${resource} not found`, 404);
    }
}

export class ConflictError extends AppError {
    constructor(message: string) {
        super(message, 409);
    }
}

export class UserAlreadyExistsError extends ConflictError {
    constructor() {
        super('User already exists');
    }
}
