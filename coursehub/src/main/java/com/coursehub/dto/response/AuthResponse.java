package com.coursehub.dto.response;

import java.util.Set;
import java.util.UUID;

public record AuthResponse(
        String accessToken,
        String tokenType,
        long expiresInMs,
        UserDto user
) {
    public record UserDto(
            UUID id,
            String email,
            String fullName,
            String avatarUrl,
            Set<String> roles
    ) {
    }
}
