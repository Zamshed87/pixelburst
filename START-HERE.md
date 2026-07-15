# Start Here — PixelBurst

## What changed from the earlier project

The previous dashboard used Docker, Trivy, ECR and EKS, but it did not use Terraform or Docker Hub and the workload itself did not strongly require Kubernetes.

This project fixes that:

- Terraform provisions VPC, EKS, managed nodes, S3, IAM and Pod Identity.
- Docker Hub stores the application image.
- GitHub Actions builds, tests, scans, creates an SBOM, pushes and deploys.
- Two API replicas and autoscaling worker pods perform real asynchronous image processing.
- Redis absorbs traffic bursts.
- S3 stores input and output objects.
- AWS credentials are not stored inside Kubernetes.
- A Network Load Balancer exposes only the API.
- Ansible is omitted because there is no server configuration task that needs it.

## First commands

```bash
unzip pixelburst-eks-project.zip
cd pixelburst-eks

export DOCKERHUB_USERNAME="YOUR_USER"
read -r -s -p "Docker Hub access token: " DOCKERHUB_TOKEN; echo
export DOCKERHUB_TOKEN

aws sts get-caller-identity

chmod +x scripts/*.sh
./scripts/bootstrap.sh
```

## During Terraform creation

Create the GitHub repository and Docker Hub public repository named `pixelburst`.

## After deployment

```bash
kubectl get pods,svc,hpa -n pixelburst -o wide
```

Open the printed URL and select **Generate demo burst**.

In another terminal:

```bash
watch -n 2 'kubectl get pods,hpa -n pixelburst'
```

## GitHub settings

Add the four secrets and three variables documented in README.md, then push to `main`.

## Important cleanup

```bash
./scripts/destroy.sh
```
