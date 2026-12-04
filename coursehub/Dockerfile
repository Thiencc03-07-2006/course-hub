# ==============================================================================
# Stage 1: Build Spring Boot executable JAR
# ==============================================================================
FROM eclipse-temurin:21-jdk-alpine AS builder
WORKDIR /build

COPY gradlew ./
COPY gradle ./gradle
COPY build.gradle settings.gradle ./
RUN chmod +x ./gradlew && ./gradlew dependencies --no-daemon

COPY src ./src
RUN ./gradlew bootJar --no-daemon -x test && rm -f build/libs/*-plain.jar

# ==============================================================================
# Stage 2: Minimal non-root runtime image
# ==============================================================================
FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app

RUN apk add --no-cache curl \
    && addgroup -S coursehub \
    && adduser -S coursehub -G coursehub

COPY --from=builder --chown=coursehub:coursehub /build/build/libs/*.jar app.jar

USER coursehub

ENV SPRING_PROFILES_ACTIVE=prod \
    PORT=8080

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD curl -fsS http://localhost:${PORT}/actuator/health || exit 1

ENTRYPOINT ["sh", "-c", "java -XX:MaxRAMPercentage=75.0 -XX:+UseG1GC -Djava.security.egd=file:/dev/./urandom -jar app.jar"]

