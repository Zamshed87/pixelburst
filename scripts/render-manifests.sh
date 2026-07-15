#!/usr/bin/env bash
set -Eeuo pipefail

: "${IMAGE:?Set IMAGE, for example yourname/pixelburst:latest}"
: "${AWS_REGION:?Set AWS_REGION}"
: "${S3_BUCKET:?Set S3_BUCKET}"

APP_VERSION="${APP_VERSION:-manual}"
GIT_SHA="${GIT_SHA:-manual}"

rm -rf rendered
mkdir -p rendered

for source in k8s/*.yaml; do
  target="rendered/$(basename "${source}")"
  sed \
    -e "s|__IMAGE__|${IMAGE}|g" \
    -e "s|__AWS_REGION__|${AWS_REGION}|g" \
    -e "s|__S3_BUCKET__|${S3_BUCKET}|g" \
    -e "s|__APP_VERSION__|${APP_VERSION}|g" \
    -e "s|__GIT_SHA__|${GIT_SHA}|g" \
    "${source}" > "${target}"
done

echo "Rendered manifests into ./rendered"
