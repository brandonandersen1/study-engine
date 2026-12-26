---
title: "11 Cluster Maintenance and Upgrades"
domain: arch
competency: cluster-upgrade
---

## At a glance

- **What it is:** upgrading Kubernetes, and adding or resetting nodes.
- **How it's configured:** kubeadm does the work. The kubelet and kubectl are packages you upgrade yourself.
- **Where it fits:** control plane first, then workers one at a time.
- **Avi AKO and VKS:** check that your AKO version supports the new Kubernetes version before you upgrade. In VKS, you change the cluster's version and it replaces the nodes for you.
- **Real-world example:** upgrade a worker at a time during business hours. Draining moves the pods, so users don't notice.

## Upgrade a kubeadm cluster

Rules:

- Go **one minor version at a time** (1.33 to 1.34, not 1.33 to 1.35).
- Take an etcd snapshot first.
- Packages come from `pkgs.k8s.io`. Each minor version has its own repo.

In the commands below, replace `1.XX` with your target version and `Y` with the patch release.

### 1. Point apt at the new version (every node)

**Edit the Kubernetes apt repo file**

```bash
sudo vi /etc/apt/sources.list.d/kubernetes.list
```

**Kubernetes apt repo line**

```text
deb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/v1.XX/deb/ /
```

**Refresh apt and list kubeadm versions**

```bash
sudo apt update
sudo apt-cache madison kubeadm
```

### 2. Upgrade the control plane node

**Upgrade kubeadm and the control plane**

```bash
sudo apt-mark unhold kubeadm
sudo apt-get install -y kubeadm='1.XX.Y-*'
sudo apt-mark hold kubeadm
sudo kubeadm upgrade plan
sudo kubeadm upgrade apply v1.XX.Y
```

Drain the node, then upgrade the kubelet and kubectl:

**Upgrade kubelet and kubectl on the control plane**

```bash
kubectl drain controlplane --ignore-daemonsets
sudo apt-mark unhold kubelet kubectl
sudo apt-get install -y kubelet='1.XX.Y-*' kubectl='1.XX.Y-*'
sudo apt-mark hold kubelet kubectl
sudo systemctl daemon-reload
sudo systemctl restart kubelet
kubectl uncordon controlplane
```

### 3. Upgrade each worker node

From the control plane, drain the worker and log in to it:

**Drain the worker and log in**

```bash
kubectl drain node01 --ignore-daemonsets
ssh node01
```

**Upgrade the worker**

```bash
sudo apt-mark unhold kubeadm kubelet kubectl
sudo apt-get install -y kubeadm='1.XX.Y-*'
sudo kubeadm upgrade node
sudo apt-get install -y kubelet='1.XX.Y-*' kubectl='1.XX.Y-*'
sudo apt-mark hold kubeadm kubelet kubectl
sudo systemctl daemon-reload
sudo systemctl restart kubelet
exit
```

**Uncordon the worker**

```bash
kubectl uncordon node01
kubectl get nodes
```

On a worker, the command is `kubeadm upgrade node`, not `upgrade apply`.

### Original v1.20 commands (historical)

These use the old apt repo, which no longer exists.

**Upgrade to v1.20 (historical)**

```bash
apt update
apt install kubeadm=1.20.0-00
kubeadm upgrade apply v1.20.0
apt install kubelet=1.20.0-00
systemctl restart kubelet
```

On the worker, `kubeadm upgrade node` replaced the `kubeadm upgrade apply` line.

## Join a worker node

**Print the join command**

```bash
kubeadm token create --print-join-command
```

It prints a command like this. Run it on the worker as root:

**Join a worker to the cluster**

```bash
kubeadm join <control-plane-ip>:6443 --token <token> --discovery-token-ca-cert-hash sha256:<hash>
```

Tokens expire after 24 hours by default.

## Reset a worker node

**Reset a worker**

```bash
kubeadm reset
```

Then remove it from the cluster, from the control plane:

**Remove a node from the cluster**

```bash
kubectl delete node <node-name>
```
