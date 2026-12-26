---
title: "01 Architecture and Components"
domain: arch
competency: cluster-architecture
---

## At a glance

- **What it is:** a control plane that decides what should run, and nodes that run it.
- **How it's configured:** on kubeadm clusters, the control plane components are static pods in `/etc/kubernetes/manifests/`. The kubelet is a systemd service.
- **Where it fits:** every component talks to the API server. Only the API server talks to etcd.
- **Avi AKO and VKS:** AKO is a pod that watches the API server and programs the Avi Controller. In VKS, a Supervisor creates and manages the workload clusters.
- **Real-world example:** you run `kubectl create deployment`. The API server stores it in etcd, the controller manager creates the pods, the scheduler picks nodes, and the kubelet starts the containers.

## Control plane components

### etcd

- Key value database that holds all cluster state.
- See **09 etcd Backup and Restore** for commands.

### API Server

- Acts as the gateway for the cluster.
- The only component that connects to etcd.
- All other components go through it to work with cluster state.
- Responsible for authentication and authorization.

### Scheduler

- Decides which pod goes on which node. It doesn't place the pod on the node. That's the kubelet's job.
- How it picks the best node:
  - **Filter:** removes nodes that don't fit the pod (CPU, memory, taints and so on).
  - **Score:** ranks the nodes that are left. Each scoring plugin gives a node 0 to 100, and the highest total wins.

### Controller Manager

- **Node Controller**
  - Monitors the status of the nodes and takes action to keep applications up.
  - Checks node status every 5 seconds.
  - Marks a node unhealthy after a grace period: 50 seconds by default since v1.32, 40 seconds before that.
  - Pods are evicted about 5 minutes later, because each pod tolerates the not-ready and unreachable taints for 300 seconds by default.
- **Replication Controller**
  - Monitors ReplicaSets and keeps the desired number of pods running at all times.

### Cloud Controller Manager

- Connects the cluster to a cloud provider's API for things like load balancers, routes and node information.

## Node components

### Kubelet

- "Master of the ship" (the node).
- Registers the node with the cluster.
- When a pod is assigned to its node, it asks the container runtime (containerd) to pull the image and run it.
- Monitors the node and its pods, and reports status to the API server.

**View kubelet options**

```bash
ps -aux | grep kubelet
```

### Kube-proxy

- Runs on each node and watches for new Services.
- Creates the rules that forward Service traffic to the pods, using iptables, IPVS or nftables.
- Some CNIs can replace it. See **08 Networking**.

### Container runtime

- Runs the containers. This is containerd on current clusters. Direct Docker Engine support (dockershim) was removed in v1.24.
- Use `crictl` on the node instead of `docker`:

**Inspect containers with crictl**

```bash
sudo crictl ps
sudo crictl ps -a
sudo crictl logs <container-id>
sudo crictl inspect <container-id>
```

**Inspect containers with Docker (older clusters)**

```bash
docker ps
docker inspect <container-name>
```

## How the objects relate

Who creates what:

- Deployment creates ReplicaSets, and a ReplicaSet creates pods. An HPA scales a Deployment or ReplicaSet.
- Jobs, DaemonSets and StatefulSets create pods. A StatefulSet also creates storage claims for its pods.
- A StorageClass creates storage on demand for a PersistentVolumeClaim.
- A Service creates Endpoints, which point at pods.

Who references what:

- Pods reference Secrets, ConfigMaps, ServiceAccounts and storage. NetworkPolicies select pods.
- A RoleBinding links a Role to a ServiceAccount. A ClusterRoleBinding links a ClusterRole to one.

PodSecurityPolicy, shown in older object diagrams, was removed in v1.25. Pod Security Admission replaced it.

## Resources

- [Kubernetes video from the original notes](https://www.youtube.com/watch?v=MTnQW9MxnRI)
