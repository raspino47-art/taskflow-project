# The bucket name contains the AWS account ID, so it is passed at init time:
#
#   terraform init -backend-config="bucket=taskflow-tfstate-$(aws sts get-caller-identity --query Account --output text)"
#
# In a brand-new account, the bucket must exist first: move this file aside,
# run init and apply, restore it, then run the command above with -migrate-state.
terraform {
  backend "s3" {
    key          = "bootstrap/terraform.tfstate"
    region       = "us-east-2"
    encrypt      = true
    use_lockfile = true
  }
}
