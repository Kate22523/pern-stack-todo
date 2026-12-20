pipeline {

    agent {
        label 'helm-agent'
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Helm Lint') {
            steps {
                sh 'helm lint helm/pern-stack-todo'
            }
        }

        stage('Generate CI Values') {
            steps {
                withCredentials([
                    string(credentialsId: 'postgres-username', variable: 'DB_USER'),
                    string(credentialsId: 'postgres-password', variable: 'DB_PASSWORD')
                ]) {

                    sh '''
                    cat > values-ci.yaml <<EOF
postgres:
  username: ${DB_USER}
  password: ${DB_PASSWORD}
EOF

                    echo "Generated CI values file"
                    ls -l values-ci.yaml
                    '''
                }
            }
        }

        stage('Helm Template') {
            steps {
                sh '''
                helm template todo-app \
                  helm/pern-stack-todo \
                  -f values-ci.yaml \
                  > rendered.yaml

                echo "Rendered successfully"
                wc -l rendered.yaml
                '''
            }
        }

        stage('Cluster Check') {
            steps {
                sh 'kubectl get pods -A'
            }
        }

        stage('AWS Authentication Check') {
            steps {
                withCredentials([
                    [$class: 'AmazonWebServicesCredentialsBinding',
                    credentialsId: 'aws-ecr-credentials']
                ]) {
                    sh '''
                        aws --version

                        aws sts get-caller-identity \
                        --query '{Account:Account,Arn:Arn}' \
                        --output json

                        aws ecr describe-repositories \
                        --region eu-west-1 \
                        --repository-names \
                            pern-stack-todo-backend \
                            pern-stack-todo-frontend \
                        --query 'repositories[].repositoryName'
                    '''
                }
            }
        }

        stage('BuildKit Check') {
            steps {
                container('buildkit') {
                    sh 'buildctl --version'
                }
            }
        }

        stage('Build and Push Backend') {
            steps {
                withCredentials([
                    [$class: 'AmazonWebServicesCredentialsBinding',
                    credentialsId: 'aws-ecr-credentials']
                ]) {
                    script {
                        def accountId = sh(
                            script: 'aws sts get-caller-identity --query Account --output text',
                            returnStdout: true
                        ).trim()

                        def registry = "${accountId}.dkr.ecr.eu-west-1.amazonaws.com"
                        def imageTag = env.GIT_COMMIT.take(7)

                        withEnv([
                            "ECR_REGISTRY=${registry}",
                            "IMAGE_TAG=${imageTag}"
                        ]) {
                            sh '''
                                set -eu
                                set +x
                                umask 077

                                mkdir -p .docker-auth

                                ECR_PASSWORD=$(aws ecr get-login-password --region eu-west-1)

                                AUTH=$(printf 'AWS:%s' "$ECR_PASSWORD" | base64 | tr -d '\n')

                                printf '{"auths":{"%s":{"auth":"%s"}}}\n' \
                                "$ECR_REGISTRY" "$AUTH" > .docker-auth/config.json

                                unset ECR_PASSWORD AUTH

                                chmod 600 .docker-auth/config.json

                                test -s .docker-auth/config.json

                                echo "ECR authentication configuration created successfully"
                            '''

                            try {
                                container('buildkit') {
                                    sh '''
                                        set -eu

                                        export DOCKER_CONFIG="$WORKSPACE/.docker-auth"
                                        echo "BuildKit authentication diagnostic"

                                        id

                                        echo "DOCKER_CONFIG=$DOCKER_CONFIG"

                                        ls -ld "$DOCKER_CONFIG"

                                        ls -l "$DOCKER_CONFIG/config.json"

                                        test -r "$DOCKER_CONFIG/config.json"

                                        echo "Authentication file is readable"

                                        buildctl-daemonless.sh build \
                                        --frontend dockerfile.v0 \
                                        --local context=. \
                                        --local dockerfile=. \
                                        --opt filename=Dockerfile \
                                        --output "type=image,name=${ECR_REGISTRY}/pern-stack-todo-backend:${IMAGE_TAG},push=true"
                                    '''
                                }
                            } finally {
                                sh 'rm -rf .docker-auth'
                            }
                        }
                    }
                }
            }
        }

        stage('Build and Push Frontend') {
            steps {
                withCredentials([
                    [$class: 'AmazonWebServicesCredentialsBinding',
                    credentialsId: 'aws-ecr-credentials']
                ]) {
                    script {
                        def accountId = sh(
                            script: 'aws sts get-caller-identity --query Account --output text',
                            returnStdout: true
                        ).trim()

                        def registry = "${accountId}.dkr.ecr.eu-west-1.amazonaws.com"
                        def imageTag = env.GIT_COMMIT.take(7)

                        withEnv([
                            "ECR_REGISTRY=${registry}",
                            "IMAGE_TAG=${imageTag}"
                        ]) {
                            sh '''
                                set -eu
                                set +x
                                umask 077

                                mkdir -p .docker-auth

                                ECR_PASSWORD=$(aws ecr get-login-password --region eu-west-1)

                                AUTH=$(printf 'AWS:%s' "$ECR_PASSWORD" | base64 | tr -d '\\n')

                                printf '{"auths":{"%s":{"auth":"%s"}}}\\n' \
                                "$ECR_REGISTRY" "$AUTH" > .docker-auth/config.json

                                unset ECR_PASSWORD AUTH

                                chmod 600 .docker-auth/config.json

                                test -s .docker-auth/config.json

                                echo "Frontend ECR authentication configuration created"
                            '''

                            try {
                                container('buildkit') {
                                    sh '''
                                        set -eu

                                        export DOCKER_CONFIG="$WORKSPACE/.docker-auth"

                                        test -r "$DOCKER_CONFIG/config.json"

                                        buildctl-daemonless.sh build \
                                        --frontend dockerfile.v0 \
                                        --local context=client \
                                        --local dockerfile=client \
                                        --opt filename=Dockerfile \
                                        --opt build-arg:REACT_APP_API_URL=/api \
                                        --output "type=image,name=${ECR_REGISTRY}/pern-stack-todo-frontend:${IMAGE_TAG},push=true"
                                    '''
                                }
                            } finally {
                                sh 'rm -rf .docker-auth'
                            }
                        }
                    }
                }
            }
        }

        stage('Refresh ECR Pull Secret') {
            steps {
                withCredentials([
                    [$class: 'AmazonWebServicesCredentialsBinding',
                    credentialsId: 'aws-ecr-credentials']
                ]) {
                    sh '''
                        set -eu
                        set +x
                        umask 077

                        ECR_REGISTRY="711962919915.dkr.ecr.eu-west-1.amazonaws.com"

                        ECR_PASSWORD=$(aws ecr get-login-password --region eu-west-1)

                        kubectl create secret docker-registry ecr-pull-secret \
                        --namespace pern-todo \
                        --docker-server="$ECR_REGISTRY" \
                        --docker-username=AWS \
                        --docker-password="$ECR_PASSWORD" \
                        --dry-run=client \
                        -o yaml | kubectl apply -f -

                        unset ECR_PASSWORD

                        kubectl get secret ecr-pull-secret -n pern-todo \
                        -o jsonpath='{.type}'

                        echo
                        echo "ECR pull Secret refreshed"
                    '''
                }
            }
        }

        stage('Deploy to K3s') {
            steps {
                withCredentials([
                    string(credentialsId: 'postgres-username', variable: 'DB_USER'),
                    string(credentialsId: 'postgres-password', variable: 'DB_PASSWORD')
                ]) {
                    sh '''
                        set -eu
                        set +x
                        umask 077

                        IMAGE_TAG=$(git rev-parse --short=7 HEAD)

                        ECR_REGISTRY="711962919915.dkr.ecr.eu-west-1.amazonaws.com"

                        cat > values-ci.yaml <<EOF
        postgres:
        username: "${DB_USER}"
        password: "${DB_PASSWORD}"
        EOF

                        helm upgrade --install todo-app helm/pern-stack-todo \
                        --namespace pern-todo \
                        --values values-ci.yaml \
                        --set-string backend.image.repository="${ECR_REGISTRY}/pern-stack-todo-backend" \
                        --set-string backend.image.tag="${IMAGE_TAG}" \
                        --set backend.image.pullPolicy=IfNotPresent \
                        --set-string frontend.image.repository="${ECR_REGISTRY}/pern-stack-todo-frontend" \
                        --set-string frontend.image.tag="${IMAGE_TAG}" \
                        --set frontend.image.pullPolicy=IfNotPresent \
                        --wait \
                        --timeout 10m

                        rm -f values-ci.yaml

                        echo "Helm deployment completed"
                    '''
                }
            }
        }

        stage('Verify Deployment') {
            steps {
                sh '''
                    set -eu

                    kubectl rollout status deployment/backend \
                    -n pern-todo \
                    --timeout=300s

                    kubectl rollout status deployment/frontend \
                    -n pern-todo \
                    --timeout=300s

                    kubectl get deployments -n pern-todo

                    echo "Frontend and backend rollouts completed"
                '''
            }
        }
    }
}