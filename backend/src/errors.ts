import type { FastifyError, FastifyInstance } from 'fastify'
import { ZodError } from 'zod'

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((error: FastifyError | ApiError | ZodError, request, reply) => {
    if (error instanceof ZodError) {
      return reply.status(400).send({
        error: 'validation_error',
        message: 'Request validation failed',
        details: error.issues,
        requestId: request.id,
      })
    }

    if (error instanceof ApiError) {
      return reply.status(error.statusCode).send({
        error: error.code,
        message: error.message,
        requestId: request.id,
      })
    }

    const databaseError = error as FastifyError & { code?: string }
    if (databaseError.code === '23505') {
      return reply.status(409).send({
        error: 'conflict',
        message: 'A record with these details already exists',
        requestId: request.id,
      })
    }

    request.log.error(error)
    return reply.status(500).send({
      error: 'internal_error',
      message: 'An unexpected error occurred',
      requestId: request.id,
    })
  })
}
