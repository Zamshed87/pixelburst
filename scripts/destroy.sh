#!/usr/bin/env bash
set -Eeuo pipefail

if command -v kubectl >/dev/null 2>&1; then
  echo "==> Delete application Service first so the NLB can be removed"
  kubectl delete service pixelburst-api \
    --namespace pixelburst \
    --ignore-not-found=true || true

  echo "==> Delete AWS Load Balancer Controller"
  helm uninstall aws-load-balancer-controller \
    --namespace kube-system || true

  sleep 30
fi

echo "==> Destroy Terraform-managed AWS resources"
terraform -chdir=terraform destroy -auto-approve

echo "Infrastructure destroyed."
echo "Your public Docker Hub image remains available as portfolio evidence."
