package com.coursehub.service;

import com.coursehub.dto.request.*;
import com.coursehub.dto.response.AuthResult;

public interface AuthService {
    void register(RegisterRequest request);
    void verifyOtp(VerifyOtpRequest request);
    void resendOtp(String email);
    AuthResult login(LoginRequest request);
    AuthResult googleLogin(String idToken);
    AuthResult refreshAccessToken(String refreshToken);
    void logout(String refreshToken);
    void forgotPassword(ForgotPasswordRequest request);
    void resetPassword(ResetPasswordRequest request);
    AuthResult mockLogin(OAuth2MockRequest request);
}
