output "aws_region" {
  value = var.aws_region
}

output "cluster_name" {
  value = module.eks.cluster_name
}

output "cluster_endpoint" {
  value = module.eks.cluster_endpoint
}

output "s3_bucket_name" {
  value = aws_s3_bucket.assets.id
}

output "vpc_id" {
  value = module.vpc.vpc_id
}

output "load_balancer_controller_role_arn" {
  value = aws_iam_role.load_balancer_controller.arn
}

output "pixelburst_role_arn" {
  value = aws_iam_role.pixelburst.arn
}
