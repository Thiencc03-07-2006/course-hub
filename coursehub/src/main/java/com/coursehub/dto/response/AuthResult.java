package com.coursehub.dto.response;

public record AuthResult(
        AuthResponse response,
        String refreshToken
) {
}

