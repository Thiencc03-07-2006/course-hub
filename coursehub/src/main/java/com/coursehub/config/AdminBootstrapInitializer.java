package com.coursehub.config;

import com.coursehub.constant.AppConstants;
import com.coursehub.entity.RoleEntity;
import com.coursehub.entity.UserEntity;
import com.coursehub.enums.UserStatus;
import com.coursehub.repository.RoleRepository;
import com.coursehub.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.HashSet;
import java.util.Set;

/**
 * Optional one-time production bootstrapper that creates an initial ADMIN account
 * only when ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD environment variables are provided.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class AdminBootstrapInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.bootstrap.admin-email:}")
    private String adminEmail;

    @Value("${app.bootstrap.admin-password:}")
    private String adminPassword;

    @Override
    @Transactional
    public void run(String... args) {
        if (!StringUtils.hasText(adminEmail) || !StringUtils.hasText(adminPassword)) {
            return;
        }
        String normalizedEmail = adminEmail.trim().toLowerCase();
        if (userRepository.existsByEmail(normalizedEmail)) {
            log.info("Admin bootstrap skipped: account already exists for {}", normalizedEmail);
            return;
        }

        RoleEntity adminRole = roleRepository.findByName(AppConstants.ROLE_ADMIN).orElse(null);
        RoleEntity studentRole = roleRepository.findByName(AppConstants.ROLE_STUDENT).orElse(null);
        if (adminRole == null) {
            log.warn("Admin bootstrap skipped: ROLE_ADMIN not found in roles table");
            return;
        }

        Set<RoleEntity> roles = new HashSet<>();
        roles.add(adminRole);
        if (studentRole != null) {
            roles.add(studentRole);
        }

        UserEntity admin = UserEntity.builder()
                .email(normalizedEmail)
                .passwordHash(passwordEncoder.encode(adminPassword))
                .fullName("CourseHub Administrator")
                .status(UserStatus.ACTIVE)
                .roles(roles)
                .build();

        userRepository.save(admin);
        log.info("Admin bootstrap created initial administrator account: {}", normalizedEmail);
    }
}

