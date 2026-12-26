---
title: "04 Deployments, ReplicaSets and Scaling"
domain: workloads
competency: deployments
---

## At a glance

- **What it is:** a Deployment gives you declarative updates for pods. It manages ReplicaSets, and each ReplicaSet keeps a set number of pods running.
- **How it's configured:** `replicas`, `selector`, `template` and `strategy` in the spec.
- **Where it fits:** the Deployment Controller moves the actual state to the desired state at a controlled rate.
- **Avi AKO and VKS:** when pods are added or removed, AKO updates the Avi pool members. In VKS, the cluster's own nodes can scale too.
- **Real-world example:** roll out a new image version with zero downtime, and undo it with one command if it breaks.

## Deployments

### Create

**Create a deployment**

```bash
kubectl create deployment --image=nginx nginx
kubectl create deployment nginx --image=nginx --replicas=4
kubectl create -f deployment_definition.yml
```

**Create the manifest file from a command**

```bash
kubectl create deployment --image=nginx nginx --dry-run=client -o yaml > deployment.yml
```

**Deployment manifest (httpd-frontend)**

```yaml
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: httpd-frontend
spec:
  replicas: 3
  selector:
    matchLabels:
      name: httpd-frontend
  template:
    metadata:
      labels:
        name: httpd-frontend
    spec:
      containers:
      - name: httpd-frontend
        image: httpd:2.4-alpine
```

`selector.matchLabels` must match `template.metadata.labels`, or the API server rejects it.

### View, scale and update

**View, scale and update a deployment**

```bash
kubectl get deployment
kubectl scale deployment nginx --replicas=4
kubectl set image deployment/nginx-deployment nginx=nginx:1.16.1
kubectl rollout status deployment/nginx-deployment
```

## Rollouts and rollbacks

**Edit a deployment to trigger a rollout**

```bash
kubectl edit deployment <name>
```

Roll out a new image by updating the definition file:

**Apply an updated definition file**

```bash
kubectl apply -f deployment-definition-file.yaml
```

Or use the CLI. Caution: the definition file will be out of sync with the pods.

**Roll out a new image from the CLI**

```bash
kubectl set image deployment <deployment-name> nginx=nginx:1.9.1
```

**Status, history and rollback**

```bash
kubectl rollout status deployment <deployment-name>
kubectl rollout history deployment <deployment-name>
kubectl rollout undo deployment <deployment-name>
kubectl rollout undo deployment <deployment-name> --to-revision=2
```

**Restart the pods without changing anything**

```bash
kubectl rollout restart deployment <deployment-name>
```

**Rolling update settings (part of a Deployment spec)**

```yaml
spec:
  minReadySeconds: 20
  progressDeadlineSeconds: 600
  replicas: 4
  revisionHistoryLimit: 10
  selector:
    matchLabels:
      name: webapp
  strategy:
    rollingUpdate:
      maxSurge: 25%
      maxUnavailable: 25%
    type: RollingUpdate
```

- `maxSurge`: how many extra pods can exist during the update.
- `maxUnavailable`: how many pods can be down during the update.
- `minReadySeconds`: how long a new pod must be ready before it counts as available.

## ReplicaSets

### Create

**Create a ReplicaSet from a file**

```bash
kubectl create -f replicaset_definition.yml
```

**ReplicaSet manifest (replicaset-2)**

```yaml
---
apiVersion: apps/v1
kind: ReplicaSet
metadata:
  name: replicaset-2
spec:
  replicas: 2
  selector:
    matchLabels:
      tier: nginx
  template:
    metadata:
      labels:
        tier: nginx
    spec:
      containers:
      - name: nginx
        image: nginx
```

### View, change and delete

**View, change and scale a ReplicaSet**

```bash
kubectl get replicaset
kubectl explain replicaset
kubectl replace -f replicaset_definition.yml
kubectl edit replicaset <name>
kubectl scale rs new-replica-set --replicas=5
```

**Delete a ReplicaSet, which also deletes its pods**

```bash
kubectl delete replicaset myapp-replicaset
```

Editing a ReplicaSet's image doesn't change pods that already exist. Delete them so new ones are created. A Deployment does this for you.

## Horizontal Pod Autoscaler (HPA)

Adds or removes pods based on CPU or other metrics. It needs Metrics Server, and the pods need CPU requests set.

**Autoscale a deployment at 80% CPU**

```bash
kubectl autoscale deployment nginx-deployment --max=3 --cpu=80%
kubectl get hpa
```

Older kubectl versions use `--cpu-percent=80` instead of `--cpu=80%`.

## Metrics Server

**Install Metrics Server (official)**

```bash
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
```

**Install Metrics Server (KodeKloud lab)**

```bash
git clone https://github.com/kodekloudhub/kubernetes-metrics-server.git
cd kubernetes-metrics-server
kubectl create -f .
```

**View node and pod metrics**

```bash
kubectl top node
kubectl top pod
```

In a home lab with self-signed kubelet certificates, Metrics Server may need the `--kubelet-insecure-tls` argument. Don't use it in production.
