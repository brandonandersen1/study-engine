---
title: "12 Troubleshooting"
domain: troubleshooting
competency: cluster-troubleshooting
---

## At a glance

- **What it is:** a repeatable order for finding what broke.
- **How to approach it:** start with what the user sees, then work inward: Service, pod, node, control plane.
- **Where it fits:** Troubleshooting is the biggest part of the CKA, at 30%.
- **Avi AKO and VKS:** if a VIP doesn't work, check the AKO logs, then the pool health in Avi. If AKO is fine, use the steps below.
- **Real-world example:** the site returns a 503. The Service has no endpoints, because someone changed a pod label.

## Quick lookup

| Symptom | Check first |
| --- | --- |
| Pod is Pending | `kubectl describe pod`, then the scheduler, resources, taints and PVCs |
| ImagePullBackOff | image name, tag and registry login |
| CrashLoopBackOff | `kubectl logs <pod> --previous` |
| Service doesn't respond | endpoints, selectors and targetPort |
| Node is NotReady | kubelet and containerd on that node |
| kubectl is refused on 6443 | kube-apiserver static pod, using `crictl` |
| Names don't resolve | CoreDNS pods and the kube-dns endpoints |

## Application troubleshooting

### 1. Check accessibility

**Test the web service**

```bash
curl http://<webservice-ip>:<node-port>
```

### 2. Check the Service

**Describe the Service**

```bash
kubectl describe service <name>
```

Make sure the selectors on the Service match the labels on the pod.

### 3. Check that the pod is running, and how many restarts it has

**Check pod status and restarts**

```bash
kubectl get pod
```

### 4. Check the pod events

**Check pod events**

```bash
kubectl describe pod <name>
```

### 5. Check the application logs

**Check application logs**

```bash
kubectl logs <pod-name>
kubectl logs <pod-name> --previous
```

Use `--previous` if the container has restarted.

### 6. Check the database

Check the DB Service, then the DB pod itself. Repeat all the steps above on the back end.

## Control plane troubleshooting

### 1. Check the nodes and pods

**Check nodes and system pods**

```bash
kubectl get nodes
kubectl get pods
kubectl get pods -n kube-system
```

If a pod is stuck in Pending, make sure the scheduler is running in kube-system.

### 2. Check the control plane services

**Check control plane static pods**

```bash
kubectl get pods -n kube-system
sudo crictl ps -a
ls /etc/kubernetes/manifests/
```

On clusters where they run as system services:

**Check control plane system services**

```bash
service kube-apiserver status
service kube-controller-manager status
service kube-scheduler status
```

**Check kubelet and kube-proxy**

```bash
systemctl status kubelet
kubectl get ds kube-proxy -n kube-system
```

### 3. Check the logs

**Check API server logs**

```bash
kubectl logs kube-apiserver-master -n kube-system
sudo journalctl -u kube-apiserver
```

When the API server is down and kubectl doesn't work:

**Read API server logs without kubectl**

```bash
sudo crictl ps -a | grep kube-apiserver
sudo crictl logs <container-id>
ls /var/log/pods/
```

### 4. Get cluster info

**Get cluster info**

```bash
kubectl cluster-info
```

## Worker node troubleshooting

### 1. Check node status and the reason

**Check node status and conditions**

```bash
kubectl get nodes
kubectl describe node <node>
```

Look at the Conditions section. `Unknown` means the node stopped reporting.

### 2. Check CPU, memory and disk

**Check CPU, memory and disk**

```bash
top
df -h
free -h
```

### 3. Check the kubelet

**Check the kubelet service**

```bash
ssh <node>
systemctl status kubelet.service
```

### 4. Check the kubelet logs

**Check the kubelet logs**

```bash
sudo journalctl -u kubelet
sudo journalctl -u kubelet -f
tail -f /var/log/syslog
```

### 5. Check the certificates

Check the expiration, the group and the CA.

**Check the kubelet certificates**

```bash
sudo openssl x509 -in /var/lib/kubelet/pki/kubelet-client-current.pem -text -noout
sudo openssl x509 -in /var/lib/kubelet/pki/kubelet.crt -text -noout
```

- `kubelet-client-current.pem`: how the kubelet logs in to the API server.
- `kubelet.crt`: the kubelet's own server certificate.

### 6. Start the kubelet

**Start the kubelet on node01**

```bash
ssh node01 "sudo systemctl start kubelet"
```

**Reload and restart the kubelet**

```bash
ssh <node>
sudo systemctl daemon-reload
sudo systemctl restart kubelet
```

## Can the worker reach the API server?

**Test the API server from a worker**

```bash
curl https://<control-plane-ip>:6443 -k
```

A 403 like this is **good news**. The network and API server work, and it only refused an anonymous user:

**403 Forbidden response from the API server (output)**

```json
{
  "kind": "Status",
  "apiVersion": "v1",
  "metadata": {
  },
  "status": "Failure",
  "message": "forbidden: User \"system:anonymous\" cannot get path \"/\"",
  "reason": "Forbidden",
  "details": {
  },
  "code": 403
}
```

A timeout or "connection refused" means a network, firewall or API server problem.

## Home lab: node NotReady

**Restart containerd and kubelet**

```bash
sudo systemctl restart containerd
sudo systemctl restart kubelet
sleep 20
kubectl get nodes
```

- The original fix also restarted Open vSwitch on the host. That did nothing, because in this lab OVS runs inside the `antrea-agent` pod:

**Restart Open vSwitch (no effect in this lab)**

```bash
sudo systemctl restart openvswitch-switch || true
```

- The root cause is still unknown. Next time, save the logs **before** you restart anything:

**Save kubelet and containerd logs**

```bash
sudo journalctl -u kubelet --since "1 hour ago" > kubelet.log
sudo journalctl -u containerd --since "1 hour ago" > containerd.log
```
