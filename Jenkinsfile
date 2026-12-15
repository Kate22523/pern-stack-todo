pipeline {
    agent any

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Info') {
            steps {
                sh 'git --version'
                sh 'pwd'
                sh 'ls -la'
            }
        }
    }
}