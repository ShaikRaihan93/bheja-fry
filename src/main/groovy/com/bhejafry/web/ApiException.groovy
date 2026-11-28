package com.bhejafry.web

import org.springframework.http.HttpStatus

/** Thrown anywhere to return { error, message } with the given status. */
class ApiException extends RuntimeException {
    final HttpStatus status
    final String code
    /** Extra fields merged into the error JSON, e.g. retryInSec. */
    final Map<String, Object> details = [:]

    ApiException(HttpStatus status, String code, String message) {
        super(message)
        this.status = status
        this.code = code
    }

    static ApiException badRequest(String msg) { new ApiException(HttpStatus.BAD_REQUEST, 'BAD_REQUEST', msg) }
    static ApiException notFound(String msg) { new ApiException(HttpStatus.NOT_FOUND, 'NOT_FOUND', msg) }
    static ApiException unauthorized(String msg) { new ApiException(HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED', msg) }
}
