# LinkedIn Publishing Guide - PixelBurst

## Project entry

**Project name**

PixelBurst - Burst-Scalable Image Optimization Platform on Amazon EKS

**Description**

Built a queue-based image optimization platform on Amazon EKS. Terraform provisioned 63 AWS resources, including a VPC, EKS 1.36, a managed node group, S3, IAM roles, EKS Pod Identity, Metrics Server, and an internet-facing Network Load Balancer. The Node.js API stored source images in S3 and queued work in Redis, while CPU-intensive Sharp workers scaled independently from one to five pods through Kubernetes HPA. The image was built with a multi-stage Dockerfile, scanned using Trivy, and published to Docker Hub. A GitHub Actions pipeline is included for tests, security scans, SBOM generation, image publishing, and EKS rollout. The deployment was validated with live health endpoints, parallel processing, S3 downloads, and complete Terraform teardown.

**Associated with**

Personal portfolio project

**Skills**

Amazon Web Services (AWS), Amazon EKS, Kubernetes, Terraform, Docker, Docker Hub, GitHub Actions, Trivy, Amazon S3, IAM, EKS Pod Identity, Redis, Node.js, Bash, Linux, DevSecOps, CI/CD

**Recommended project media**

1. `docs/images/pixelburst-linkedin-cover.png`
2. GitHub repository link
3. `docs/images/evidence/15-pixelburst-dashboard.png`
4. `docs/images/evidence/21-job-processing-results.png`

## Featured section title

PixelBurst - AWS EKS DevSecOps Portfolio Project

## Featured section description

A real queue-based image optimization platform deployed on Amazon EKS with Terraform, Docker, Docker Hub, Trivy, S3, Redis, EKS Pod Identity, NLB, Metrics Server, and Kubernetes HPA. Includes architecture, source code, deployment evidence, security scans, and full cleanup validation.

## LinkedIn post

I recently completed **PixelBurst**, a burst-scalable image optimization platform built to demonstrate a realistic AWS EKS and DevSecOps workflow.

The application accepts image jobs through stateless API pods, stores objects in Amazon S3, buffers work in Redis, and processes images through independently scalable worker pods.

### What I implemented

- Terraform-based AWS infrastructure
- Amazon EKS 1.36 with a managed node group
- Two stateless API replicas
- Redis-based asynchronous job queue
- Worker Horizontal Pod Autoscaler from 1 to 5 replicas
- Amazon S3 for source and processed objects
- EKS Pod Identity for temporary AWS permissions
- AWS Load Balancer Controller and internet-facing NLB
- Multi-stage Docker build and Docker Hub registry
- Trivy filesystem, secret, IaC, and container scans
- GitHub Actions workflow for CI/CD and SBOM generation

### Validation

- Processed concurrent generated image jobs
- Observed worker CPU at approximately 586m
- Verified multiple worker pod names in the processing table
- Downloaded processed outputs from S3
- Validated health and status endpoints
- Destroyed all 63 Terraform-managed AWS resources after testing

This project helped me connect application behavior, Kubernetes scaling, AWS identity, cloud networking, container security, and cost-aware infrastructure lifecycle management in one implementation.

Repository: `<add-your-github-repository-url>`

#AWS #AmazonEKS #Kubernetes #Terraform #Docker #DevOps #DevSecOps #GitHubActions #Trivy #CloudEngineering #SRE

## CV bullets

- Built a burst-scalable image optimization platform on Amazon EKS using Terraform, Docker, Kubernetes, Redis, Amazon S3, EKS Pod Identity, and an internet-facing Network Load Balancer.
- Designed independent API and CPU-intensive worker tiers; configured Kubernetes HPA to scale workers from 1 to 5 replicas using Metrics Server.
- Implemented multi-stage container builds, Trivy security gates, Docker Hub publishing, health probes, resource controls, rolling updates, and a GitHub Actions delivery workflow.
- Validated concurrent processing, S3 output downloads, approximately 586m worker CPU utilization, and complete destruction of 63 Terraform-managed AWS resources.
