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

        stage('Deploy') {
            steps {
                sh '''
                helm upgrade --install \
                  todo-app \
                  helm/pern-stack-todo \
                  -n pern-todo \
                  -f values-ci.yaml
                '''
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
    }
}