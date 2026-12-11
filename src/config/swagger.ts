import swaggerJSDoc from 'swagger-jsdoc';
import { API_PREFIX } from './env';

const options: swaggerJSDoc.Options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Dive Logbook API',
            version: '1.0.0',
            description: 'REST API for managing dive logs and sites'
        },
        servers: [
            {
                url: API_PREFIX,
            },
        ],
        components: {
            // Adds the "Authorize" button to Swagger UI. Routes that list
            // security: [{ bearerAuth: [] }] show a padlock and send the token.
            securitySchemes: {
                bearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                },
            },
            schemas: {
                // What errorHandler sends for any AppError (404, 409, ...) and for a 500
                ErrorResponse: {
                    type: 'object',
                    properties: {
                        error: { type: 'string', example: 'NotFoundError' },
                        message: { type: 'string', example: 'Dive not found' },
                    },
                },
                // What errorHandler sends for a ValidationError (400)
                ValidationErrorResponse: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', example: false },
                        message: { type: 'string', example: 'Validation failed' },
                        errors: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    path: {
                                        type: 'array',
                                        items: { oneOf: [{ type: 'string' }, { type: 'integer' }] },
                                        example: ['body', 'maxDepth'],
                                    },
                                    message: { type: 'string', example: 'Too big: expected number to be <=130' },
                                },
                            },
                        },
                    },
                },
            },
        },
    },
    // Where swagger-jsdoc looks for @openapi comments
    apis: ['./src/controllers/*.ts', './src/models/*.ts', './src/validation/*.ts']
};

export const swaggerSpec = swaggerJSDoc(options);