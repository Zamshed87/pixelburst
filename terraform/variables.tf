variable "aws_region" {
  description = "AWS Region used for the EKS cluster and S3 bucket."
  type        = string
  default     = "ap-southeast-1"
}

variable "project_name" {
  description = "Prefix used for resources."
  type        = string
  default     = "pixelburst"
}

variable "cluster_name" {
  description = "Amazon EKS cluster name."
  type        = string
  default     = "pixelburst-eks"
}

variable "kubernetes_version" {
  description = "Amazon EKS Kubernetes version."
  type        = string
  default     = "1.36"
}

variable "node_instance_type" {
  description = "Managed node group EC2 instance type."
  type        = string
  default     = "t3.medium"
}
