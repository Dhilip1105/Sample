pipeline {
    agent any
    options { disableConcurrentBuilds(); timestamps(); skipDefaultCheckout(true) }
    parameters {
        booleanParam(name: 'DEPLOY_TO_MINIKUBE', defaultValue: false, description: 'Deploy only this sample to the local Minikube cluster')
        booleanParam(name: 'SIMULATE_BUILD_FAILURE', defaultValue: false, description: 'Intentionally fail before Docker build for notification testing')
    }
    stages {
        stage('Checkout') { steps { checkout scm } }
        stage('Test') { steps { script { if (isUnix()) { sh 'npm test' } else { bat 'npm test' } }; script { if (params.SIMULATE_BUILD_FAILURE) { error('DEMO_BUILD_FAILURE: intentional pipeline failure') } } } }
        stage('Docker build') { steps { script { if (isUnix()) { sh "docker build -t nexus-sample-app:build-${env.BUILD_NUMBER} ." } else { bat "docker build -t nexus-sample-app:build-${env.BUILD_NUMBER} ." } } } }
        stage('Deploy to Minikube') {
            when { expression { params.DEPLOY_TO_MINIKUBE } }
            steps { script { if (isUnix()) { sh "node scripts/deploy.js nexus-sample-app:build-${env.BUILD_NUMBER}" } else { bat "node scripts/deploy.js nexus-sample-app:build-${env.BUILD_NUMBER}" } } }
        }
    }
    post { success { echo 'Sample pipeline completed successfully' }; failure { echo 'Sample pipeline failed; inspect console output' } }
}
