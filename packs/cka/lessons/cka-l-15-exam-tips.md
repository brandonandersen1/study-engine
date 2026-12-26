---
title: "15 Exam Tips"
---

## Work faster

- Editing YAML in a terminal is slow. Generate it with `kubectl run` or `kubectl create` plus `--dry-run=client -o yaml`, then edit it.
- Sometimes one command is all you need. If the task is a pod or deployment with a certain name and image, you may not need YAML at all.
- Imperative commands are good for one-time tasks, even if you work declaratively the rest of the time.

## Check your own work

In the exam, nobody tells you whether your answer is right. Verify it yourself. If the task is a pod with a specific image, run `kubectl describe pod` and check the name and image.

## Commands to know by heart

### Pod

**Pod commands**

```bash
kubectl run nginx --image=nginx
kubectl run nginx --image=nginx --dry-run=client -o yaml
```

### Deployment

**Deployment commands**

```bash
kubectl create deployment --image=nginx nginx
kubectl create deployment --image=nginx nginx --dry-run=client -o yaml
kubectl create deployment nginx --image=nginx --replicas=4
kubectl scale deployment nginx --replicas=4
kubectl create deployment nginx --image=nginx --dry-run=client -o yaml > nginx-deployment.yaml
```

### Service

**Service commands**

```bash
kubectl expose pod redis --port=6379 --name redis-service --dry-run=client -o yaml
kubectl create service clusterip redis --tcp=6379:6379 --dry-run=client -o yaml
kubectl expose pod nginx --type=NodePort --port=80 --name=nginx-service --dry-run=client -o yaml
kubectl create service nodeport nginx --tcp=80:80 --node-port=30080 --dry-run=client -o yaml
```

- `kubectl expose` uses the pod's labels, but can't set a node port.
- `kubectl create service` can set a node port, but doesn't use the pod's labels.
- More detail is in **08 Networking**.

## Common traps

- `kubectl exec` needs `--` before the command.
- `capabilities` only works at the container level.
- Inspect a CSR before you approve it.
- `echo -n` when you encode a Secret.
- Match the Service selector to the pod labels.
- `kubeadm upgrade apply` on the first control plane node, `kubeadm upgrade node` on the workers.

## Bookmarks

- [kubectl conventions](https://kubernetes.io/docs/reference/kubectl/conventions/)
- [kubectl command reference](https://kubernetes.io/docs/reference/generated/kubectl/kubectl-commands)
