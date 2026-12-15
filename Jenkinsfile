pipeline {
    agent any

    stages {

        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Helm Validate') {
            steps {
                sh 'helm lint helm/pern-stack-todo'
            }
        }

        stage('Template Rendering') {
            steps {
                sh 'helm template todo-app helm/pern-stack-todo'
            }
        }
    }
}