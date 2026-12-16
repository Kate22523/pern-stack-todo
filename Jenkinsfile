pipeline {

    agent {
        label 'helm-agent'
    }

    stages {

        stage('Tool Check') {
            steps {
                sh 'git --version'
                sh 'kubectl version --client'
                sh 'helm version'
            }
        }
    }
}