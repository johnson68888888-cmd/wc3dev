# Gate toolchain image: scripts/gate/remote.sh builds it on the executor as wc3dev-gate:<hash of this file>, empty context.
# Node (same version as the dev hosts; remote.sh compares and refuses a mismatch), git (tests call git ls-files),
# Playwright chromium + its runtime libraries + mesa-vulkan-drivers (WebGPU e2e on executors reuses this image).
# Every download goes through the LAN package hub: remote.sh passes PKGCACHE_DL=http://<hub>/https/ plus http_proxy
# (Debian apt) and no_proxy=<hub host>; the base image comes through the executor's Docker registry mirror.
# Base pinned by multi-arch digest (debian:trixie-slim); bump here and the hash changes, executors rebuild.
FROM debian@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0
ARG TARGETARCH
ARG PKGCACHE_DL=https://
RUN printf 'Acquire::Retries "8";\n' > /etc/apt/apt.conf.d/80retry \
 && apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
      ca-certificates git xz-utils procps libatomic1 mesa-vulkan-drivers \
 && rm -rf /var/lib/apt/lists/*
# Node: official tarballs, sha256 pinned per arch (change together with the dev hosts' Node).
ADD --checksum=sha256:99064162db575e6a4cf77a6c34ea278b41d535808078766ec6ebd833915e872b ${PKGCACHE_DL}nodejs.org/dist/v26.14.0/node-v26.14.0-linux-arm64.tar.xz /src/node-arm64.tar.xz
ADD --checksum=sha256:9d71dc178e15eb59247e7acfc863b1ad501d0c8feffbec81ff775d43cfb0e8f1 ${PKGCACHE_DL}nodejs.org/dist/v26.14.0/node-v26.14.0-linux-x64.tar.xz /src/node-amd64.tar.xz
RUN tar xJf "/src/node-$TARGETARCH.tar.xz" -C /usr/local --strip-components=1 && rm -rf /src && node --version
# Playwright version = package-lock's @playwright/test (scripts/gate/remote-sched-selftest.sh checks it).
ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright
RUN npm_config_registry=${PKGCACHE_DL}registry.npmjs.org/ PLAYWRIGHT_DOWNLOAD_HOST=${PKGCACHE_DL}cdn.playwright.dev \
      npx -y playwright@1.65.2 install --with-deps chromium \
 && chmod -R a+rX /ms-playwright && rm -rf /root/.npm /var/lib/apt/lists/*
RUN git config --system safe.directory "*"
