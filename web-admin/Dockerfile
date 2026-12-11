# =========================
# Stage 1: Build application
# =========================
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B dependency:go-offline
COPY src ./src
RUN mvn -B clean package

# =========================
# Stage 2: Runtime
# =========================
FROM eclipse-temurin:21-jre
WORKDIR /app
RUN groupadd --system appgroup \
    && useradd --system --gid appgroup appuser
COPY --from=build --chown=appuser:appgroup \
    /app/target/cqs-admin-0.0.1-SNAPSHOT.jar \
    /app/app.jar
USER appuser
ENV SERVER_PORT=8080
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]