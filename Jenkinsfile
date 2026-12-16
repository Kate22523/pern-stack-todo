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

        stage('Cluster Check') {
            steps {
                sh 'kubectl get pods -A'
            }
        }

    }
}