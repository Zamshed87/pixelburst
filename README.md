# PixelBurst - Burst-Scalable Image Optimization on Amazon EKS

![PixelBurst AWS architecture](docs/images/pixelburst-aws-architecture-v2.png)

PixelBurst is a queue-based image optimization platform created to demonstrate a realistic DevSecOps workflow on Amazon Web Services. The system accepts image uploads through a stateless API, stores source files in Amazon S3, buffers work in Redis, and uses independently scalable worker pods to resize, sharpen, compress, and convert images.

The project was deployed and validated on Amazon EKS, then fully destroyed with Terraform after evidence was captured. The public endpoint shown in the screenshots is no longer active.

## What this project demonstrates

- Infrastructure as Code with Terraform
- Amazon EKS 1.36 and an EKS managed node group
- Docker multi-stage builds and Docker Hub publishing
- GitHub Actions workflow for tests, security scanning, image publishing, and Kubernetes rollout
- Trivy filesystem, secret, IaC, and container-image scanning
- CycloneDX SBOM generation in CI
- Queue-based asynchronous processing with Redis
- Horizontal Pod Autoscaler for CPU-heavy workers
- Amazon S3 object storage with lifecycle cleanup
- EKS Pod Identity for temporary S3 permissions
- AWS Load Balancer Controller and an internet-facing Network Load Balancer
- Kubernetes probes, resource limits, rolling updates, a PodDisruptionBudget, and non-root application containers
- Repeatable cleanup of all Terraform-managed AWS resources

> The GitHub Actions pipeline is included and ready to configure. The deployment evidence in this repository was captured from the manual bootstrap workflow.

## Architecture

```text
Developer push
      |
      v
GitHub -> GitHub Actions -> Docker build -> Trivy scan -> Docker Hub
                                                        |
                                                        v
                                              Amazon EKS deployment
                                                        |
Internet -> AWS Network Load Balancer -> API pods (2 replicas)
                                          |          |
                                          |          +-> Amazon S3 source objects
                                          v
                                      Redis queue
                                          |
                                          v
                              Worker HPA (1-5 replicas)
                                          |
                                          v
                                Amazon S3 processed objects
```

### Why EKS is justified

PixelBurst contains workloads with different scaling and availability characteristics:

- The API tier is stateless and runs with two replicas for availability and rolling updates.
- Redis absorbs upload bursts so the API does not wait for CPU-intensive image processing.
- Worker pods perform expensive Sharp operations and scale independently from one to five replicas.
- Metrics Server supplies CPU metrics to the Horizontal Pod Autoscaler.
- S3 keeps objects outside the cluster and lets pods remain disposable.
- Pod Identity grants temporary AWS permissions without putting access keys in Kubernetes Secrets.

## Validated result

The deployment was validated with generated high-resolution image jobs. During the test:

- Two API pods, one Redis pod, and worker pods ran successfully.
- The API health endpoint returned `healthy`.
- The status endpoint reported active workers and completed jobs.
- Worker CPU reached approximately `586m` during processing.
- Multiple worker pod names appeared in the job table, demonstrating scale-out and parallel processing.
- Processed objects were written to S3 and downloaded successfully.
- Terraform removed 63 managed resources after the test.

## Evidence

### Live application

![PixelBurst dashboard](docs/images/evidence/15-pixelburst-dashboard.png)

### Parallel job processing and downloads

![PixelBurst processing results](docs/images/evidence/21-job-processing-results.png)

### Kubernetes state, service, HPA, and API validation

![Kubernetes production state](docs/images/evidence/12-kubernetes-production-state.png)

### Worker CPU utilization

![Worker CPU](docs/images/evidence/20-worker-cpu.png)

### Amazon EKS add-ons

![EKS add-ons](docs/images/evidence/25-eks-addons.png)

### Network Load Balancer

![AWS Network Load Balancer](docs/images/evidence/24-network-load-balancer.png)

### S3 input and processed prefixes

![PixelBurst S3 bucket](docs/images/evidence/18-s3-pixelburst-bucket.png)

### Docker Hub image

![Docker Hub image](docs/images/evidence/22-dockerhub-image.png)

### Complete Terraform cleanup

![Terraform destroy](docs/images/evidence/30-terraform-destroy.png)

All supplied deployment screenshots are available in [`docs/images/evidence`](docs/images/evidence). Sensitive account identifiers, usernames, hostnames, IP addresses, endpoints, ARNs, and exposed ports have been redacted.

## Technology stack

| Area | Technology |
|---|---|
| Application | Node.js 24, Express, Sharp |
| Queue | Redis |
| Object storage | Amazon S3 |
| Containers | Docker, Docker Hub |
| Orchestration | Amazon EKS, Kubernetes |
| Autoscaling | Metrics Server, HPA |
| AWS identity | EKS Pod Identity |
| Exposure | AWS Load Balancer Controller, NLB |
| Infrastructure | Terraform |
| CI/CD | GitHub Actions |
| Security | Trivy, CycloneDX SBOM |
| Automation | Bash, kubectl, Helm, AWS CLI |

## Repository layout

```text
.
├── .github/workflows/ci-cd.yml
├── docs/
│   ├── images/
│   │   ├── pixelburst-aws-architecture.png
│   │   ├── pixelburst-linkedin-cover.png
│   │   └── evidence/
│   ├── LINKEDIN-GUIDE.md
│   ├── SCREENSHOT-INDEX.md
│   └── VALIDATION.md
├── k8s/
│   ├── 00-namespace.yaml
│   ├── 01-config.yaml
│   ├── 02-redis.yaml
│   ├── 03-api.yaml
│   └── 04-worker.yaml
├── public/
├── scripts/
│   ├── bootstrap.sh
│   ├── destroy.sh
│   └── render-manifests.sh
├── src/
├── terraform/
├── Dockerfile
├── package.json
└── package-lock.json
```

## Prerequisites

Install and configure:

- AWS CLI
- Terraform
- Docker
- kubectl
- Helm
- Git

Create a **public** Docker Hub repository named `pixelburst` and generate a Docker Hub access token.

Do not use AWS account root access keys. Use a dedicated IAM identity or a GitHub OIDC role.

## Deploy manually

```bash
export DOCKERHUB_USERNAME="<dockerhub-user>"
read -r -s -p "Docker Hub token: " DOCKERHUB_TOKEN
export DOCKERHUB_TOKEN

auth_result=$(aws sts get-caller-identity)
printf '%s\n' "$auth_result"

chmod +x scripts/*.sh
./scripts/bootstrap.sh
```

The bootstrap script performs the following:

1. Initializes and applies Terraform.
2. Creates the VPC, EKS cluster, managed node group, S3 bucket, IAM roles, and Pod Identity associations.
3. Installs AWS Load Balancer Controller with Helm.
4. Builds the multi-stage Docker image.
5. Runs Trivy filesystem and image scans.
6. Pushes the immutable image tag to Docker Hub.
7. Renders Kubernetes manifests with runtime values.
8. Deploys Redis, API pods, worker pods, the HPA, and NLB service.
9. Prints the application endpoint.

## Demonstrate worker autoscaling

Open the dashboard and click **Generate demo burst**, or call the endpoint:

```bash
APP_HOST=$(kubectl get service pixelburst-api \
  -n pixelburst \
  -o jsonpath='{.status.loadBalancer.ingress[0].hostname}')

curl -fsS -X POST \
  "http://${APP_HOST}/api/demo-burst" \
  -H 'Content-Type: application/json' \
  -d '{"count":20}'
```

Monitor the worker tier:

```bash
watch -n 2 'kubectl get pods,hpa -n pixelburst'
```

Monitor CPU:

```bash
watch -n 2 'kubectl top pods -n pixelburst'
```

## GitHub Actions configuration

Add these repository secrets:

```text
DOCKERHUB_USERNAME
DOCKERHUB_TOKEN
AWS_ACCESS_KEY_ID
AWS_SECRET_ACCESS_KEY
```

Add these repository variables:

```text
AWS_REGION
EKS_CLUSTER_NAME
S3_BUCKET
```

For a long-lived implementation, replace static AWS keys with GitHub OIDC and an assumable IAM role.

The workflow executes:

```text
Checkout
  -> npm ci and tests
  -> Docker Buildx build
  -> Trivy source, secret, and IaC scan
  -> Trivy critical image gate
  -> CycloneDX SBOM
  -> Docker Hub push
  -> kubectl rollout to EKS
```

## Security decisions

- Application image runs as the non-root `node` user.
- API and worker containers drop Linux capabilities.
- Read-only root filesystem is enabled for application pods.
- Health and readiness probes control service registration.
- S3 blocks public access and uses server-side encryption.
- S3 demo objects expire automatically.
- Pod Identity avoids static AWS credentials in Kubernetes.
- Trivy checks packages, secrets, Dockerfile, Terraform, and Kubernetes manifests.

## Troubleshooting lessons captured during delivery

### Reproducible npm registry

The package lock was regenerated against the public npm registry, and `.npmrc` is copied into the Docker dependency stage. This prevents a lock file from referencing an inaccessible internal package mirror.

### Kubernetes `runAsNonRoot` with named users

Kubelet cannot always verify a named image user as non-root. The application image still declares `USER node`; the Kubernetes manifests avoid an unverifiable pod-level `runAsNonRoot` check while retaining restrictive container security settings.

### NLB readiness

The NLB endpoint becomes useful only after API pods are ready and registered as healthy targets. A provisioned DNS name alone does not guarantee a working application.

## Destroy all AWS resources

Capture evidence first, then run:

```bash
./scripts/destroy.sh
```

Verify cleanup:

```bash
aws eks list-clusters --region "$AWS_REGION"
terraform -chdir=terraform show
```

The successful validation returned an empty cluster list and an empty Terraform state.

## Portfolio summary

> Built PixelBurst, a burst-scalable image optimization platform on Amazon EKS. Terraform provisioned 63 AWS resources, including a VPC, EKS 1.36, a managed node group, S3, IAM, Pod Identity, Metrics Server, and an internet-facing NLB. The queue-based Node.js application used two API replicas, Redis, and CPU-intensive Sharp workers that scaled independently with Kubernetes HPA. Images were built through a multi-stage Dockerfile, scanned using Trivy, published to Docker Hub, and deployed with Kubernetes manifests. The implementation was validated with parallel image processing, S3 output downloads, health endpoints, and complete Terraform cleanup.

## License

MIT
