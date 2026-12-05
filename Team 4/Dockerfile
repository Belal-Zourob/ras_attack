FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /workspace

COPY pom.xml .
RUN mvn dependency:go-offline -B

COPY src ./src
RUN mvn clean package -DskipTests -B

FROM eclipse-temurin:21-jre-jammy
WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates tzdata \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system vaultgroup \
    && useradd --system --gid vaultgroup --create-home --home-dir /home/vaultuser vaultuser \
    && mkdir -p /app/data/storage \
    && chown -R vaultuser:vaultgroup /app

USER vaultuser

COPY --from=build /workspace/target/secure-note-vault-1.0.0.jar /app/app.jar

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "/app/app.jar"]