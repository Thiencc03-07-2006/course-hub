package com.coursehub.exception;

import org.springframework.http.HttpStatus;

/**
 * Exception thrown when an authenticated user attempts an action outside their permissions or ownership.
 */
public class ForbiddenException extends CourseHubException {
    public ForbiddenException(String errorCode, String message) {
        super(errorCode, message, HttpStatus.FORBIDDEN);
    }

    public ForbiddenException(String message) {
        super("FORBIDDEN", message, HttpStatus.FORBIDDEN);
    }
}

