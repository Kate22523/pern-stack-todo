pipeline {

    agent {
        label 'helm-agent'
    }

    stages {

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
    }
}