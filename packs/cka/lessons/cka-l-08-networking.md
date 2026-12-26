---
title: "08 Networking: Services, CNI, DNS and kube-proxy"
domain: networking
competency: services
---

## At a glance

- **What it is:** how pods get IPs, find each other by name, and get reached through a stable address.
- **How it's configured:** the CNI plugin sets up pod networking, Service objects define stable addresses, and CoreDNS turns names into IPs.
- **Where it fits:** CNI connects pods across nodes, kube-proxy sends Service traffic to pods, and Ingress or a load balancer brings outside traffic in.
- **Avi AKO and VKS:** AKO turns a LoadBalancer Service into an Avi virtual service with a real VIP. VKS clusters commonly use Antrea as the CNI.
- **Real-world example:** the frontend calls `http://pay-service.critical-space:8282`. CoreDNS returns the ClusterIP, and kube-proxy sends the request to a healthy pod.

## Services

### Ports

Port names are from the perspective of the Service.

- **targetPort:** the port the app is listening on.
- **port:** the port on the Service itself.
- **nodePort:** the port on the node (30000 to 32767).

### Service types

| Type | Reachable from | Use it for |
| --- | --- | --- |
| ClusterIP (default) | inside the cluster | app to app traffic |
| NodePort | any node IP and port | labs, or behind an external load balancer |
| LoadBalancer | an external IP | production traffic. In your lab, Avi provides the VIP through AKO |
| ExternalName | inside the cluster | a DNS alias to an outside name |

### View

**View Services**

```bash
kubectl get svc
kubectl get svc | grep LoadBalancer
kubectl describe service <name>
```

### Create from a command

**Create a Service from a deployment**

```bash
kubectl expose deployment <name> --name=webapp-service --target-port=8080 --type=NodePort --port=8080 --dry-run=client -o yaml > services.yaml
```

**ClusterIP Service named redis-service that exposes the redis pod on port 6379:**

**ClusterIP Service with kubectl expose (redis-service)**

```bash
kubectl expose pod redis --port=6379 --name redis-service --dry-run=client -o yaml
```

This uses the pod's labels as selectors automatically.

**ClusterIP Service with kubectl create service (redis)**

```bash
kubectl create service clusterip redis --tcp=6379:6379 --dry-run=client -o yaml
```

This doesn't use the pod's labels. It assumes the selector is `app=redis`, and you can't pass in a different one. If your pod has other labels, generate the file and fix the selectors before you create the Service.

**NodePort Service that exposes the nginx pod's port 80 on port 30080 on the nodes:**

**NodePort Service with kubectl expose (nginx-service)**

```bash
kubectl expose pod nginx --type=NodePort --port=80 --name=nginx-service --dry-run=client -o yaml
```

This uses the pod's labels, but you can't set the node port. Generate the file and add the node port by hand.

**NodePort Service with kubectl create service (nginx)**

```bash
kubectl create service nodeport nginx --tcp=80:80 --node-port=30080 --dry-run=client -o yaml
```

This sets the node port, but doesn't use the pod's labels.

**Recommendation:** use `kubectl expose`. If you need a specific node port, generate the file and add `nodePort` before you create the Service.

### Service YAML

**NodePort Service manifest (ingress)**

```yaml
---
apiVersion: v1
kind: Service
metadata:
  name: ingress
  namespace: ingress-space
spec:
  type: NodePort
  ports:
  - port: 80
    targetPort: 80
    protocol: TCP
    nodePort: 30080
    name: http
  - port: 443
    targetPort: 443
    protocol: TCP
    name: https
  selector:
    name: nginx-ingress
```

### Service has no endpoints

If a Service doesn't work, check that it found any pods:

**Check Service endpoints**

```bash
kubectl get endpointslices -l kubernetes.io/service-name=<service-name>
kubectl get ep <service-name>
```

An empty list usually means the Service selector doesn't match the pod labels, or the pods aren't ready.

## Inspect networking

### On the node

**Check node interfaces, routes and ports**

```bash
# interfaces: look for one with your network plugin's name
ip addr
ifconfig -a

# status of one interface
ip link show docker0

# routing table
ip route

# listening ports
ss -nplt
netstat -nplt
```

### Inside a pod

**Open a shell in a pod**

```bash
kubectl exec -it <pod-name> -- sh
```

**Show the pod's routing table**

```bash
ip r
```

### Find the network plugin

**Find the CNI configuration and binaries**

```bash
# CNI configuration
ls /etc/cni/net.d/

# CNI plugin binaries
ls /opt/cni/bin/
```

On clusters older than v1.24, you can also check the kubelet flag:

**Find the kubelet network-plugin flag (before v1.24)**

```bash
ps -aux | grep kubelet | grep --color network-plugin=
```

### Find the IP ranges

**Find the pod IP range**

```bash
grep cluster-cidr /etc/kubernetes/manifests/kube-controller-manager.yaml
kubectl get nodes -o jsonpath='{.items[*].spec.podCIDR}'
```

**Find the Service IP range**

```bash
grep cluster-ip-range /etc/kubernetes/manifests/kube-apiserver.yaml
```

**Find the pod IP range (Weave)**

```bash
kubectl logs -n kube-system weave-net-8jg6t weave | grep --color ipalloc
```

## Network plugins (CNI)

Kubernetes uses CNI plugins to set up pod networking. The container runtime runs the plugin when a pod starts.

- `/etc/cni/net.d/`: the plugin configuration. If there are several files, the first one in alphabetical order is used.
- `/opt/cni/bin/`: the plugin binaries.
- On clusters older than v1.24, the kubelet ran the plugins using its `--cni-bin-dir` and `--network-plugin` flags. Both flags are gone.

| Plugin | NetworkPolicy | Notes |
| --- | --- | --- |
| Antrea | yes | Used in your lab and common in VKS. Required for AKO NodePortLocal |
| Calico | yes | Popular, with advanced policies and BGP |
| Cilium | yes | Uses eBPF and can replace kube-proxy |
| Flannel | **no** | Simple. Good for labs |
| Weave Net | yes | **Archived.** Don't use it for new clusters |

**Install Flannel**

```bash
kubectl apply -f https://github.com/flannel-io/flannel/releases/latest/download/kube-flannel.yml
```

Install Calico (check the Calico docs for the current version and URL):

**Install Calico**

```bash
curl https://docs.projectcalico.org/manifests/calico.yaml -O
kubectl apply -f calico.yaml
```

Weave Net, from the original notes. This URL has been shut down:

**Install Weave Net (historical)**

```bash
kubectl apply -f "https://cloud.weave.works/k8s/net?k8s-version=$(kubectl version | base64 | tr -d '\n')"
```

Exam note: if a task asks you to install a CNI, it gives you the URL.

## DNS (CoreDNS)

Kubernetes uses CoreDNS, a flexible and extensible DNS server, as the cluster DNS.

**Name format:** `<service>.<namespace>.svc.cluster.local`

**Memory:** in large clusters, CoreDNS memory use depends mostly on the number of pods and Services. The size of the DNS cache and the number of queries per second also matter.

Kubernetes objects for CoreDNS:

1. A ServiceAccount named `coredns`
2. A ClusterRole named `system:coredns`
3. A ClusterRoleBinding named `system:coredns`
4. A Deployment named `coredns`
5. A ConfigMap named `coredns`, which holds the Corefile
6. A Service named `kube-dns`

Port 53 is used for DNS resolution.

**Check the root domain**

```bash
kubectl describe configmap coredns -n kube-system | grep kubernetes
```

The part of the Corefile that handles cluster.local and reverse lookups:

**Corefile kubernetes block**

```text
kubernetes cluster.local in-addr.arpa ip6.arpa {
   pods insecure
   fallthrough in-addr.arpa ip6.arpa
   ttl 30
}
```

This line forwards everything outside the cluster to the node's DNS servers. Older versions used `proxy` instead of `forward`:

**Corefile forward rule**

```text
forward . /etc/resolv.conf
```

### Troubleshoot CoreDNS

**1. Pods are Pending.** Check that a network plugin is installed.

**2. Pods are in CrashLoopBackOff or Error.**

Old Docker with SELinux can cause this. Fix it one of these ways:

- Upgrade to a newer version of Docker.
- Disable SELinux.
- Set `allowPrivilegeEscalation` to true in the CoreDNS deployment:

**Allow privilege escalation in CoreDNS**

```bash
kubectl -n kube-system get deployment coredns -o yaml | \
sed 's/allowPrivilegeEscalation: false/allowPrivilegeEscalation: true/g' | \
kubectl apply -f -
```

A DNS loop can also cause it. Work around it one of these ways:

- Point the kubelet at the real resolv.conf by adding this to the kubelet config YAML. With systemd-resolved, the real file is usually `/run/systemd/resolve/resolv.conf`:

**Kubelet resolvConf setting**

```yaml
resolvConf: <path-to-your-real-resolv-conf-file>
```

- Disable the local DNS cache on the nodes, and restore `/etc/resolv.conf` to the original.
- Quick fix: in the Corefile, replace `forward . /etc/resolv.conf` with your upstream DNS, such as `forward . 8.8.8.8`. This only fixes CoreDNS. The kubelet still passes the bad resolv.conf to pods that use the node's DNS settings.

**3. Pods and Service look fine.** Check that the kube-dns Service has endpoints:

**Check kube-dns endpoints**

```bash
kubectl -n kube-system get ep kube-dns
```

If there are none, check that the Service uses the correct selectors and ports.

**Test DNS from a temporary pod**

```bash
kubectl run dnstest --image=busybox:1.28 --rm -it --restart=Never -- nslookup kubernetes.default
```

## kube-proxy

kube-proxy runs on each node and maintains the network rules that let traffic reach pods, from inside or outside the cluster.

- In a kubeadm cluster, it runs as a DaemonSet.
- It watches Services and their endpoints.
- When a client connects to a Service's virtual IP, kube-proxy's rules send the traffic to an actual pod.

**Check the kube-proxy mode**

```bash
kubectl logs -n kube-system <kube-proxy-pod> | grep mode
kubectl logs -n kube-system kube-proxy-bt5t8 | grep mode
kubectl -n kube-system get configmap kube-proxy -o yaml | grep mode
```

**Describe the kube-proxy DaemonSet**

```bash
kubectl describe ds kube-proxy -n kube-system
```

**kube-proxy start command (output)**

```text
Command:
  /usr/local/bin/kube-proxy
  --config=/var/lib/kube-proxy/config.conf
  --hostname-override=$(NODE_NAME)
```

The config file sets the clusterCIDR, proxy mode, ipvs, iptables, bindAddress, kubeconfig and more.

### Troubleshoot kube-proxy

1. Check that the kube-proxy pod in the kube-system namespace is running.
2. Check the kube-proxy logs.
3. Check that the ConfigMap is defined correctly and the config file is correct.
4. Check that the kubeconfig is defined in the ConfigMap.
5. Check that kube-proxy is running inside the container:

**Check kube-proxy listening ports**

```bash
netstat -plan | grep kube-proxy
```

**kube-proxy listening ports (output)**

```text
tcp    0   0 0.0.0.0:30081       0.0.0.0:*           LISTEN       1/kube-proxy
tcp    0   0 127.0.0.1:10249     0.0.0.0:*           LISTEN       1/kube-proxy
tcp    0   0 172.17.0.12:33706   172.17.0.12:6443    ESTABLISHED  1/kube-proxy
tcp6   0   0 :::10256            :::*                LISTEN       1/kube-proxy
```

## Linux network namespaces

If you can't ping one namespace from the other, make sure you set the netmask (`/24`) with the IP address:

**Set an IP address in a network namespace**

```bash
ip -n red addr add 192.168.1.10/24 dev veth-red
```

Also check FirewallD and iptables rules. Either add rules to allow traffic between the namespaces, or disable iptables (only in a learning environment).

## References

- [Debug Services](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/)
- [Debug DNS resolution](https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/)
