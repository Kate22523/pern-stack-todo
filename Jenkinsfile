pipeline {
    environment {
        AWS_REGION = 'eu-west-1'
        ECR_REGISTRY = '711962919915.dkr.ecr.eu-west-1.amazonaws.com'
    }

    agent {
        label 'helm-agent'
    }
    
    options {
        disableConcurrentBuilds()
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

        stage('Save Previous Helm Revision') {
            steps {
                script {
                    env.PREVIOUS_HELM_REVISION = sh(
                        script: '''
                            helm history todo-app \
                            -n pern-todo \
                            -o json |
                            python3 -c 'import json,sys; h=json.load(sys.stdin); d=[r for r in h if r["status"] == "deployed"]; print(d[-1]["revision"] if d else "")'
                        ''',
                        returnStdout: true
                    ).trim()

                    if (!env.PREVIOUS_HELM_REVISION) {
                        error("No previously deployed Helm revision found")
                    }

                    echo "Previous Helm revision: ${env.PREVIOUS_HELM_REVISION}"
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

                        trap 'rm -f values-ci.json' EXIT

                        IMAGE_TAG=$(git rev-parse --short=7 HEAD)

                        python3 -c 'import json, os; json.dump({"postgres": {"username": os.environ["DB_USER"], "password": os.environ["DB_PASSWORD"]}}, open("values-ci.json", "w"))'

                        echo "CI values file generated"

                        helm upgrade --install todo-app helm/pern-stack-todo \
                        --namespace pern-todo \
                        --values values-ci.json \
                        --set-string backend.image.repository="${ECR_REGISTRY}/pern-stack-todo-backend" \
                        --set-string backend.image.tag="${IMAGE_TAG}" \
                        --set backend.image.pullPolicy=IfNotPresent \
                        --set-string frontend.image.repository="${ECR_REGISTRY}/pern-stack-todo-frontend" \
                        --set-string frontend.image.tag="${IMAGE_TAG}" \
                        --set frontend.image.pullPolicy=IfNotPresent \
                        --wait \
                        --atomic \
                        --timeout 10m

                        echo "Helm upgrade completed"

                        kubectl get deployments -n pern-todo \
                        -o custom-columns=NAME:.metadata.name,IMAGE:.spec.template.spec.containers[0].image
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

        stage('Verify Image Versions') {
            steps {
                sh '''
                    set -eu

                    IMAGE_TAG=$(git rev-parse --short=7 HEAD)

                    EXPECTED_BACKEND="${ECR_REGISTRY}/pern-stack-todo-backend:${IMAGE_TAG}"
                    EXPECTED_FRONTEND="${ECR_REGISTRY}/pern-stack-todo-frontend:${IMAGE_TAG}"

                    ACTUAL_BACKEND=$(kubectl get deployment backend \
                    -n pern-todo \
                    -o jsonpath='{.spec.template.spec.containers[0].image}')

                    ACTUAL_FRONTEND=$(kubectl get deployment frontend \
                    -n pern-todo \
                    -o jsonpath='{.spec.template.spec.containers[0].image}')

                    test "$ACTUAL_BACKEND" = "$EXPECTED_BACKEND"
                    test "$ACTUAL_FRONTEND" = "$EXPECTED_FRONTEND"

                    echo "Both deployments use the expected ECR images"
                '''
            }
        }
<<<<<<< Updated upstream
        
        stage('Application Smoke Test') {
            steps {
                sh '''
                    set -eu

                    kubectl port-forward \
                    svc/backend \
                    15000:5000 \
                    -n pern-todo \
                    > /tmp/pern-port-forward.log 2>&1 &

                    PF_PID=$!

                    trap 'kill "$PF_PID" 2>/dev/null || true' EXIT

                    echo "Waiting for backend API..."

                    SUCCESS=0

                    for i in $(seq 1 20); do
                        if curl -fsS http://127.0.0.1:15000/ready > /dev/null; then
                            SUCCESS=1
                            break
                        fi

                        sleep 2
                    done

                    if [ "$SUCCESS" -ne 1 ]; then
                        echo "Backend readiness smoke test failed"
                        exit 1
                    fi

                    curl -fsS http://127.0.0.1:15000/health

                    echo "Application smoke test passed"
                '''
=======

        stage('Smoke Test and Rollback') {
            steps {
                script {
                    try {
                        sh '''
                            set -eu

                            PORT=15000

                            kubectl port-forward \
                            svc/backend \
                            ${PORT}:5000 \
                            -n pern-todo \
                            > /tmp/pern-port-forward.log 2>&1 &

                            PF_PID=$!

                            trap 'kill "$PF_PID" 2>/dev/null || true' EXIT

                            echo "Waiting for backend readiness..."

                            SUCCESS=0

                            for i in $(seq 1 20); do
                                if curl -fsS \
                                http://127.0.0.1:${PORT}/ready \
                                > /dev/null; then
                                    SUCCESS=1
                                    break
                                fi

                                sleep 2
                            done

                            if [ "$SUCCESS" -ne 1 ]; then
                                echo "ERROR: Backend readiness test failed"
                                exit 1
                            fi

                            echo "Checking backend liveness..."

                            curl -fsS \
                            http://127.0.0.1:${PORT}/health \
                            > /dev/null

                            echo "Checking Todo API..."

                            curl -fsS \
                            http://127.0.0.1:${PORT}/api/todos \
                            > /dev/null

                            echo "All smoke tests passed!"
                        '''
                    } catch (err) {
                        echo "Smoke test failed. Rolling back Helm release..."

                        try {
                            sh """
                                helm rollback todo-app ${env.PREVIOUS_HELM_REVISION} \
                                -n pern-todo \
                                --wait \
                                --timeout 10m

                                kubectl rollout status deployment/backend \
                                -n pern-todo \
                                --timeout=300s

                                kubectl rollout status deployment/frontend \
                                -n pern-todo \
                                --timeout=300s
                            """

                            echo "Rollback completed successfully"
                        } catch (rollbackError) {
                            echo "Rollback failed: ${rollbackError}"
                        }

                        error("Deployment smoke test failed. Check rollback logs.")
                    }
                }
>>>>>>> Stashed changes
            }
        }
    }
}