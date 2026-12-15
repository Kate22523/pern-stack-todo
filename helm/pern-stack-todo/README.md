## Helm Usage Reference

| Task | Command |
|--------|--------|
| Render manifests locally | `helm template todo-app ./helm/pern-stack-todo` |
| Install chart | `helm install todo-app ./helm/pern-stack-todo -n pern-todo --create-namespace` |
| Upgrade deployment | `helm upgrade todo-app ./helm/pern-stack-todo -n pern-todo` |
| Upgrade with custom values | `helm upgrade todo-app ./helm/pern-stack-todo -n pern-todo -f values-local.yaml` |
| View installed releases | `helm list -n pern-todo` |
| View release values | `helm get values todo-app -n pern-todo` |
| View rendered manifests | `helm get manifest todo-app -n pern-todo` |
| Roll back to previous revision | `helm rollback todo-app 1 -n pern-todo` |
| Uninstall release | `helm uninstall todo-app -n pern-todo` |
| Validate chart syntax | `helm lint ./helm/pern-stack-todo` |

## Troubleshooting Guide

| Symptom | Likely Cause | Fix |
|----------|-------------|-----|
| `ImagePullBackOff` | Local image not available to K3s or imagePullPolicy incorrect | Verify image exists with `sudo k3s crictl images` and use `imagePullPolicy: Never` |
| `Invalid URL` in backend logs | Missing PostgreSQL environment variable (often `PG_PORT`) | Check environment variables inside backend pod |
| `relation "todo" does not exist` | Database schema has not been initialized | Create table manually or use initialization SQL script |
| `Cannot GET /api/todos` | Backend routes do not match Ingress path configuration | Align Express routes with Traefik routing strategy |
| `Unexpected token '<'` in browser console | Frontend expected JSON but received HTML | Verify API routing and backend endpoint paths |
| `No available server` from Traefik | Service has no healthy pod endpoints | Check pod status and service endpoints |
| `Error: ErrImagePull` | Kubernetes trying to pull local images from Docker Hub | Import images into K3s containerd or use local image references |
| Frontend loads but cannot create todos | API calls failing or backend unavailable | Check browser network tab and backend logs |
| PostgreSQL pod restarts cause data loss | Missing PersistentVolumeClaim | Verify PVC is bound and mounted |
| Secret values not available in backend | Incorrect Secret key mapping | Verify `secretKeyRef` key names match Secret data keys |

## Useful Debug Commands

### Cluster Status

```bash
kubectl get all -n pern-todo
```

### Pod Logs

```bash
kubectl logs deployment/backend -n pern-todo

kubectl logs deployment/frontend -n pern-todo

kubectl logs deployment/postgres -n pern-todo
```

### Kubernetes Secrets

```bash
kubectl get secrets -n pern-todo

kubectl describe secret postgres-secret -n pern-todo
```

### Check Ingress

```bash
kubectl get ingress -n pern-todo

kubectl describe ingress -n pern-todo
```

### Verify Service Endpoints

```bash
kubectl get endpoints -n pern-todo
```

### Inspect Environment Variables

```bash
kubectl exec -it deployment/backend -n pern-todo -- printenv
```

## Lessons Learned

During development the following issues were encountered and resolved:

- Docker Compose to Kubernetes migration
- Local image management in K3s
- Traefik ingress routing
- React API path configuration
- PostgreSQL persistence with PVCs
- Kubernetes Secrets integration
- Backend environment variable troubleshooting
- Helm template debugging

These issues provided practical experience with real-world Kubernetes and DevOps troubleshooting workflows.

## Architecture Diagram

```mermaid {preview="true"}
flowchart TB

    User[User Browser]

    subgraph Kubernetes Cluster
        Traefik[Traefik Ingress]

        FrontendSvc[Frontend Service]
        FrontendPod[Frontend Pod<br/>React + Nginx]

        BackendSvc[Backend Service]
        BackendPod[Backend Pod<br/>Node.js Express API]

        PostgresSvc[PostgreSQL Service]
        PostgresPod[PostgreSQL Pod]

        Secret[PostgreSQL Secret]

        PVC[(Persistent Volume Claim)]
    end

    User -->|todo.local| Traefik

    Traefik -->|/| FrontendSvc
    FrontendSvc --> FrontendPod

    Traefik -->|/api| BackendSvc
    BackendSvc --> BackendPod

    BackendPod --> PostgresSvc
    PostgresSvc --> PostgresPod

    Secret --> BackendPod
    Secret --> PostgresPod

    PostgresPod --> PVC
```

## End-to-End Deployment Architecture

```mermaid {preview="true"}
flowchart LR

    Developer[Developer]

    GitHub[GitHub Repository]

    Helm[Helm Chart]

    Traefik[Traefik Ingress]

    Frontend[Frontend Deployment]
    Backend[Backend Deployment]

    Postgres[PostgreSQL]

    PVC[(Persistent Volume)]

    Developer --> GitHub

    GitHub --> Helm

    Helm --> Frontend
    Helm --> Backend
    Helm --> Postgres

    Traefik --> Frontend
    Traefik --> Backend

    Backend --> Postgres

    Postgres --> PVC
```