FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY . .
ARG MODULE
RUN mvn -pl ${MODULE} -am package -DskipTests -q

FROM eclipse-temurin:17-jre
WORKDIR /app
ARG MODULE
COPY --from=build /src/${MODULE}/target/app.jar /app/app.jar
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
