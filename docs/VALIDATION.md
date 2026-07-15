# Validation Report

## Verified from the completed AWS deployment

- Terraform successfully created 63 resources.
- Amazon EKS 1.36 became Active.
- Managed node group became Ready.
- VPC CNI, CoreDNS, kube-proxy, Metrics Server, and EKS Pod Identity Agent became Active.
- AWS Load Balancer Controller deployed successfully.
- Docker image built and pushed to Docker Hub.
- Trivy repository, IaC, secret, and container-image scans executed.
- Redis, two API pods, and worker pods reached Running state.
- `/healthz` returned `healthy`.
- `/api/status` returned application, queue, worker, release, pod, and namespace information.
- Generated image jobs were processed and written to Amazon S3.
- Worker CPU reached approximately 586m during processing.
- Multiple worker pod names appeared in the job table, validating parallel worker processing.
- Terraform destroy removed all 63 resources.
- Post-destroy checks returned no EKS clusters, no matching load balancer, no non-terminated project EC2 instances, and an empty Terraform state.

## Source-package checks performed before delivery

- Bash syntax checks passed for all scripts.
- JavaScript syntax checks passed for server, worker, launcher, and browser code.
- Kubernetes YAML parsing passed for all manifests.
- GitHub Actions YAML parsing passed.
- The package lock contains only public npm registry URLs.
- No AWS access key, secret key, account ID, or Docker Hub credential is stored in the source package.
- Screenshots were re-saved without metadata and sensitive visual fields were redacted.

## Important scope note

The included GitHub Actions workflow is configured but was not the source of the captured live deployment. The documented deployment was completed through `scripts/bootstrap.sh` and verified manually.
