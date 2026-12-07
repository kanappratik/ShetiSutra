FROM maven:3.9.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY . .
ARG MODULE=gateway
ENV MAVEN_OPTS="-Xms128m -Xmx384m"
RUN --mount=type=cache,target=/root/.m2 mvn -B -pl ${MODULE} -am package -DskipTests

FROM eclipse-temurin:17-jre
WORKDIR /app
ARG MODULE=gateway
COPY --from=build /src/${MODULE}/target/app.jar /app/app.jar
ENV JAVA_TOOL_OPTIONS="-Xms48m -Xmx192m -XX:+UseSerialGC -XX:TieredStopAtLevel=1"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
