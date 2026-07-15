# Publish PixelBurst to GitHub

## 1. Review the sanitized repository

```bash
grep -RInE 'AKIA|ASIA|aws_secret_access_key|DOCKERHUB_TOKEN=|[0-9]{12}' . \
  --exclude-dir=.git \
  --exclude='*.png' || true
```

The command should return no credentials or account identifiers.

## 2. Initialize Git

```bash
git init
git branch -M main
git add .
git status
git commit -m "feat: publish PixelBurst AWS EKS DevSecOps project"
```

## 3. Create the GitHub repository

Create a public repository named `pixelburst`, without adding a generated README, `.gitignore`, or license because they already exist locally.

## 4. Push

```bash
git remote add origin https://github.com/<github-user>/pixelburst.git
git push -u origin main
```

## 5. Configure GitHub Actions

Repository secrets:

```text
DOCKERHUB_USERNAME
DOCKERHUB_TOKEN
AWS_ACCESS_KEY_ID
AWS_SECRET_ACCESS_KEY
```

Repository variables:

```text
AWS_REGION
EKS_CLUSTER_NAME
S3_BUCKET
```

Use a dedicated IAM deployment identity or GitHub OIDC. Never add AWS account root credentials.

## 6. Recommended repository settings

- Add the description: `Burst-scalable image optimization platform on Amazon EKS with Terraform, Docker, Trivy, S3, Redis and Kubernetes HPA.`
- Add topics: `aws`, `eks`, `kubernetes`, `terraform`, `docker`, `devops`, `devsecops`, `trivy`, `github-actions`, `redis`, `nodejs`, `s3`.
- Pin the repository on the GitHub profile.
- Keep `docs/images/pixelburst-aws-architecture.png` near the top of the README.
