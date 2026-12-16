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

        stage('Helm Template') {
            steps {
                sh 'helm template todo-app helm/pern-stack-todo'
            }
        }

        stage('Deploy') {
            steps {
                sh '''
                helm upgrade --install \
                    todo-app \
                    helm/pern-stack-todo \
                    -n pern-todo \
                    -f values-local.yaml
                '''
            }
        }
    }
}