package com.bhejafry.web

import groovy.util.logging.Slf4j
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.web.bind.MethodArgumentNotValidException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.servlet.resource.NoResourceFoundException

@Slf4j
@RestControllerAdvice
class ApiExceptionHandler {

    @ExceptionHandler(ApiException)
    ResponseEntity<Map> api(ApiException e) {
        ResponseEntity.status(e.status).body([error: e.code, message: e.message] + e.details)
    }

    @ExceptionHandler(MethodArgumentNotValidException)
    ResponseEntity<Map> invalid(MethodArgumentNotValidException e) {
        def msg = e.bindingResult.fieldErrors.collect { "${it.field} ${it.defaultMessage}" }.join(', ')
        ResponseEntity.badRequest().body([error: 'VALIDATION', message: msg])
    }

    @ExceptionHandler(HttpMessageNotReadableException)
    ResponseEntity<Map> unreadable(HttpMessageNotReadableException e) {
        ResponseEntity.badRequest().body([error: 'BAD_REQUEST', message: 'Malformed request body'])
    }

    @ExceptionHandler(NoResourceFoundException)
    ResponseEntity<Map> noResource(NoResourceFoundException e) {
        ResponseEntity.status(HttpStatus.NOT_FOUND).body([error: 'NOT_FOUND', message: 'Not found'])
    }

    @ExceptionHandler(Exception)
    ResponseEntity<Map> other(Exception e) {
        log.error('Unhandled error', e)
        ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body([error: 'INTERNAL', message: 'Something went wrong'])
    }
}
