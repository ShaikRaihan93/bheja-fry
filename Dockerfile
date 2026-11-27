FROM eclipse-temurin:17-jdk AS build
WORKDIR /src
COPY gradlew settings.gradle build.gradle gradle.properties ./
COPY gradle gradle
RUN ./gradlew --no-daemon dependencies > /dev/null
COPY src src
RUN ./gradlew --no-daemon bootJar -x test

FROM eclipse-temurin:17-jre
WORKDIR /app
RUN useradd -r -u 1001 bheja
COPY --from=build /src/build/libs/*.jar app.jar
USER bheja
EXPOSE 8096
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
