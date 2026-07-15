#!/usr/bin/env bash
set -Eeuo pipefail

for command in aws terraform kubectl helm docker curl; do
  command -v "${command}" >/dev/null 2>&1 || {
    echo "Missing required command: ${command}" >&2
    exit 1
  }
done

: "${DOCKERHUB_USERNAME:?Export DOCKERHUB_USERNAME}"
: "${DOCKERHUB_TOKEN:?Export DOCKERHUB_TOKEN}"

TRIVY_VERSION="${TRIVY_VERSION:-v0.72.0}"
IMAGE_TAG="${IMAGE_TAG:-manual-$(date +%Y%m%d%H%M%S)}"
IMAGE="${DOCKERHUB_USERNAME}/pixelburst:${IMAGE_TAG}"

echo "==> Verify AWS identity"
aws sts get-caller-identity

echo "==> Provision AWS infrastructure with Terraform"
terraform -chdir=terraform init
terraform -chdir=terraform apply -auto-approve

AWS_REGION="$(terraform -chdir=terraform output -raw aws_region)"
CLUSTER_NAME="$(terraform -chdir=terraform output -raw cluster_name)"
S3_BUCKET="$(terraform -chdir=terraform output -raw s3_bucket_name)"
VPC_ID="$(terraform -chdir=terraform output -raw vpc_id)"

echo "==> Connect kubectl to EKS"
aws eks update-kubeconfig \
  --region "${AWS_REGION}" \
  --name "${CLUSTER_NAME}"

echo "==> Install AWS Load Balancer Controller"
kubectl create serviceaccount aws-load-balancer-controller \
  --namespace kube-system \
  --dry-run=client \
  -o yaml | kubectl apply -f -

helm repo add eks https://aws.github.io/eks-charts >/dev/null 2>&1 || true
helm repo update eks

helm upgrade --install aws-load-balancer-controller \
  eks/aws-load-balancer-controller \
  --namespace kube-system \
  --version 1.14.0 \
  --set clusterName="${CLUSTER_NAME}" \
  --set serviceAccount.create=false \
  --set serviceAccount.name=aws-load-balancer-controller \
  --set region="${AWS_REGION}" \
  --set vpcId="${VPC_ID}" \
  --wait \
  --timeout 5m

echo "==> Build the application image"
printf '%s' "${DOCKERHUB_TOKEN}" \
  | docker login --username "${DOCKERHUB_USERNAME}" --password-stdin

docker build -t "${IMAGE}" .

mkdir -p .bin
if [[ ! -x .bin/trivy ]]; then
  echo "==> Install pinned Trivy ${TRIVY_VERSION}"
  curl -sfL https://raw.githubusercontent.com/aquasecurity/trivy/main/contrib/install.sh \
    | sh -s -- -b .bin "${TRIVY_VERSION}"
fi

echo "==> Scan source, Terraform and Kubernetes configuration"
.bin/trivy fs \
  --scanners vuln,secret,misconfig \
  --severity HIGH,CRITICAL \
  --exit-code 0 \
  --no-progress .

echo "==> Enforce critical container vulnerability gate"
.bin/trivy image \
  --severity CRITICAL \
  --ignore-unfixed \
  --exit-code 1 \
  --no-progress \
  "${IMAGE}"

echo "==> Push image to Docker Hub"
docker push "${IMAGE}"

echo "==> Render and deploy Kubernetes resources"
export IMAGE AWS_REGION S3_BUCKET
export APP_VERSION="${IMAGE_TAG}"
export GIT_SHA="manual"

./scripts/render-manifests.sh
kubectl apply -f rendered/

kubectl rollout status deployment/redis \
  --namespace pixelburst \
  --timeout=300s

kubectl rollout status deployment/pixelburst-api \
  --namespace pixelburst \
  --timeout=300s

kubectl rollout status deployment/pixelburst-worker \
  --namespace pixelburst \
  --timeout=300s

echo "==> Waiting for the public NLB hostname"
for _ in $(seq 1 45); do
  HOSTNAME="$(kubectl get service pixelburst-api \
    --namespace pixelburst \
    -o jsonpath='{.status.loadBalancer.ingress[0].hostname}' 2>/dev/null || true)"

  if [[ -n "${HOSTNAME}" ]]; then
    echo
    echo "PixelBurst URL: http://${HOSTNAME}"
    echo "S3 bucket:      ${S3_BUCKET}"
    echo "Docker image:   ${IMAGE}"
    echo
    kubectl get pods,service,hpa \
      --namespace pixelburst \
      -o wide
    exit 0
  fi

  printf "."
  sleep 10
done

echo
echo "The app is deployed, but the NLB is still provisioning."
echo "Run: kubectl get svc -n pixelburst -w"
