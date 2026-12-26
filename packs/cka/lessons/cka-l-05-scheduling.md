---
title: "05 Scheduling and Nodes"
domain: workloads
competency: scheduling
---

## At a glance

- **What it is:** the ways you control which node a pod runs on, and how you take nodes in and out of service.
- **How it's configured:** labels and selectors, `nodeName`, `nodeSelector`, affinity, taints and tolerations.
- **Where it fits:** the scheduler reads these settings when it filters and scores nodes.
- **Avi AKO and VKS:** in NodePort mode, nodes are the Avi pool members, so node changes affect the pool. In VKS, node pools can carry labels and taints.
- **Real-world example:** taint GPU nodes so only AI workloads that tolerate the taint can run there.

## Nodes

**View nodes**

```bash
kubectl get nodes
kubectl get nodes -o wide
kubectl describe node <node-name>
```

### Drain, cordon and uncordon

Drain empties the node of applications and marks it unschedulable:

**Drain node01**

```bash
kubectl drain node01 --ignore-daemonsets
```

Cordon only marks the node unschedulable. Running pods stay:

**Cordon a node**

```bash
kubectl cordon <node-name>
```

**Uncordon a node**

```bash
kubectl uncordon <node-name>
```

- Pods with no controller block a drain unless you add `--force`, which deletes them for good.
- Pods using `emptyDir` need `--delete-emptydir-data`.

## Labels and selectors

- **Label:** a key value pair attached to an object.
- **Selector:** a way to search for labels.

**Select on several labels at once**

```bash
kubectl get all --selector env=prod,bu=finance,tier=frontend
```

### Node selectors

**Label the node**

```bash
kubectl label node node01 size=large
```

**Pod with a node selector**

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: nginx
spec:
  containers:
  - image: nginx
    name: nginx
  nodeSelector:
    size: large
```

## Manually assign a pod to a node

Add the `nodeName` field in the YAML file. This skips the scheduler.

**Pod assigned to node01 with nodeName**

```yaml
---
apiVersion: v1
kind: Pod
metadata:
  name: nginx
spec:
  containers:
  - image: nginx
    name: nginx
  nodeName: node01
```

## Taints and tolerations

A taint on a node repels pods. A toleration on a pod lets it ignore the taint.

| Effect | What it does |
| --- | --- |
| NoSchedule | New pods without the toleration aren't scheduled there |
| PreferNoSchedule | The scheduler tries to avoid the node, but it's not guaranteed |
| NoExecute | New pods are blocked, and running pods without the toleration are evicted |

Create a taint with a key of spray, a value of mortein and an effect of NoSchedule:

**Taint node01 with NoSchedule**

```bash
kubectl taint nodes node01 spray=mortein:NoSchedule
```

Remove the taint from the control plane (note the `-` at the end):

**Remove the control plane taint**

```bash
kubectl taint nodes controlplane node-role.kubernetes.io/control-plane:NoSchedule-
```

Clusters older than v1.24 use `node-role.kubernetes.io/master` as the key.

**Pod with a toleration (bee)**

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: bee
spec:
  containers:
  - name: bee
    image: nginx
  tolerations:
  - key: spray
    operator: Equal
    value: mortein
    effect: NoSchedule
```

A toleration only **allows** the pod on that node. To force it there, add a node selector or affinity too.
