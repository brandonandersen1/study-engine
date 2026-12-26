---
title: "14 Avi AKO: Pod Connectivity Modes"
---

## At a glance

- **What it is:** AKO's `serviceType` setting decides **how the Avi Service Engine (SE) reaches the pods** behind an Ingress, Route, Gateway or LoadBalancer Service.
- **How it's configured:** `L7Settings.serviceType` in the AKO Helm values.
- **Where it fits:** between the Avi VIP and your pods.
- **VKS:** NodePortLocal is common in VKS and TKG clusters, because they use Antrea.
- **Source:** Broadcom/VMware AKO training slide "AKO Pod Connectivity Comparison" (2024).

## Comparison

|  | ClusterIP | NodePort | NodePortLocal (NPL) |
| --- | --- | --- | --- |
| SE to pod connectivity | Direct to pod IP | To node IP and port | Direct to pod, exposed as node IP and port |
| Network requirement | SE must be **directly connected to the node network** | SE can sit on any routable subnet | SE can sit on any routable subnet |
| SE group scope | **Dedicated SE group per cluster** | Can be shared across clusters | Can be shared across clusters |
| Health monitor | To pod | To Service | To pod |
| Persistence | Supported | **Not supported** | Supported |
| Ingress backend Service type | ClusterIP | NodePort | ClusterIP |
| CNI | Any supported | Any supported | **Antrea 0.13+** only |

AKO supported CNIs: Calico, Flannel, Canal, Antrea, NCP, OpenShift SDN.

## Network path

**Traffic path for each mode**

```text
ClusterIP:      client -> Avi VIP (on the SE) -> pod IP
NodePort:       client -> Avi VIP (on the SE) -> node IP:nodePort -> kube-proxy -> pod
NodePortLocal:  client -> Avi VIP (on the SE) -> node IP:NPL port -> that one pod
```

## Why each mode works this way

- **ClusterIP:** pod IPs (like 10.244.x.x) only exist inside the cluster. AKO adds static routes on the SE ("the pod CIDR of node X is reachable through node X's IP"), so the SE needs a leg on the node network. The routes belong to one cluster, so the SE group can't be shared.
- **NodePort:** the SE sends to `nodeIP:nodePort`, and **kube-proxy** picks the pod. Avi can't see which pod answered. It can only health check the Service as a whole, and it can't pin a client to a pod.
- **NodePortLocal:** Antrea opens a port on the node that maps to **one specific pod** (default range 61000 to 62000). It writes the mapping into the pod's `nodeportlocal.antrea.io` annotation. AKO reads it and adds each `nodeIP:port` to the Avi pool. You get the routing of NodePort with the per-pod control of ClusterIP, and no kube-proxy hop.

## Configure it

**AKO Helm values**

```yaml
AKOSettings:
  clusterName: my-cluster
  cniPlugin: antrea # tells AKO which CNI to expect
L7Settings:
  serviceType: ClusterIP # ClusterIP, NodePort or NodePortLocal
```

**Check the AKO serviceType and CNI**

```bash
kubectl -n avi-system get configmap avi-k8s-config -o yaml | grep -iE "servicetype|cniplugin"
```

**Check a pod's NodePortLocal mapping**

```bash
kubectl get pod <pod> -o jsonpath='{.metadata.annotations.nodeportlocal\.antrea\.io}'
```

For NodePortLocal, the Antrea `NodePortLocal` feature must be on. It's on by default in recent releases.

## Which one to pick

- **ClusterIP:** SEs can sit on the node network, each cluster has its own SE group, and you want per-pod persistence.
- **NodePort:** SEs are on a separate routable network, SE groups are shared, any CNI, and you don't need persistence.
- **NodePortLocal:** SEs are on a separate network, SE groups are shared, you run Antrea, **and** you want per-pod health checks and persistence.

## Real-world examples

These are illustrative.

- **ClusterIP:** one production cluster runs a shopping cart that needs sticky sessions. It gets its own SE group on the node network.
- **NodePort:** several dev clusters use Calico and run stateless APIs. They share one SE group on a separate subnet.
- **NodePortLocal:** a platform team runs many Antrea clusters. The SEs are shared on a load balancer network, and the apps still need per-pod health checks and sticky sessions.

## Lab tips

- If the SE VIP network is the same subnet as the nodes, ClusterIP mode works, because the SE already has a leg on the node network.
- The AKO log warnings "nodeportlocal.antrea.io annotation not found" are harmless in ClusterIP mode. No pod has the annotation, because NodePortLocal is off.
