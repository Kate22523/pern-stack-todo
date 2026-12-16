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

        stage('Helm Template With Credentials') {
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

                    helm template todo-app helm/pern-stack-todo \
                    -f values-ci.yaml
                    '''
                }
            }
        }

        stage('Render') {
            steps {
                withCredentials([
                    string(credentialsId: 'postgres-username', variable: 'DB_USER'),
                    string(credentialsId: 'postgres-password', variable: 'DB_PASSWORD')
                ]) {
                    sh '''
                    cat > values-ci.yaml << EOF
        postgres:
        username: ${DB_USER}
        password: ${DB_PASSWORD}
        EOF

                    echo "Generated values file"

                    ls -l values-ci.yaml

                    helm template todo-app helm/pern-stack-todo \
                    -f values-ci.yaml > rendered.yaml

                    echo "Template rendered successfully"

                    wc -l rendered.yaml
                    '''
                }
            }
        }
        
        stage('Deploy') {
            steps {

                withCredentials([
                    string(credentialsId: 'postgres-username', variable: 'DB_USER'),
                    string(credentialsId: 'postgres-password', variable: 'DB_PASSWORD')
                ]) {

                    sh '''
                    cat > values-ci.yaml << EOF
                    postgres:
                    username: ${DB_USER}
                    password: ${DB_PASSWORD}
                    EOF

                    helm upgrade --install \
                    todo-app \
                    helm/pern-stack-todo \
                    -n pern-todo \
                    -f values-ci.yaml
                    '''
                }
            }
        }
    }
}