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
    }
}