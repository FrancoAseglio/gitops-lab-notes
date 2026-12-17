# 1. Base image
FROM node:22-alpine

# 2. Sets the execution path inside the container
WORKDIR /usr/src/app

# 3. Layer Caching optimization: Copy package manifests first
COPY package.json package-lock.json ./

# 4. Dependency installation
RUN npm ci --omit=dev && npm cache clean --force

# 5. Application deployment: Copy the rest of the application source code
COPY --chown=node:node . .

# 6. The version /version reports: docker build --build-arg APP_VERSION=1.0
ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION

# 7. Documents the container listens on port 3000 at runtime
EXPOSE 3000

# 8. Run without root privileges
USER node

# 9. Immutable binary execution for the container
ENTRYPOINT ["node"]

# 10. Default args passed to ENTRYPOINT (can be overridden at runtime)
CMD ["server.js"]
