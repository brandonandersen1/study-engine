---
title: "Corrections and outdated facts"
---

## Corrections made

These lines were wrong or out of date in the original note.

| Original | Now |
| --- | --- |
| Kubernetes restarts the whole pod when one container fails | The kubelet restarts only the container that failed |
| Init container failure reruns all init containers | Only the failed one is retried. All rerun if the pod itself restarts |
| Node grace period is 40 seconds | 50 seconds since v1.32 |
| Scheduler ranks nodes 1 to 10 | Each scoring plugin scores 0 to 100 |
| ETCDCTL\_API defaults to version 2 | Version 3 is the default since etcd 3.4 |
| `etcdctl snapshot restore` | `etcdutl snapshot restore` from etcd 3.6 |
| `--trusted-ca-file` in kube-apiserver | It's an etcd flag. kube-apiserver uses `--client-ca-file` and `--etcd-cafile` |
| Docker as the container runtime | containerd, checked with `crictl` |
| kubelet `--network-plugin` flag | Removed in v1.24. Check `/etc/cni/net.d/` |
| Weave Net install | Archived. Use Antrea, Calico, Cilium or Flannel |
| `proxy . /etc/resolv.conf` in the Corefile | `forward . /etc/resolv.conf` |
| CoreDNS roles named coredns and kube-dns | `system:coredns` |
| Ingress `extensions/v1beta1` | `networking.k8s.io/v1` |
| Taint key `node-role.kubernetes.io/master` | `node-role.kubernetes.io/control-plane` |
| Upgrade with `kubeadm=1.20.0-00` | `pkgs.k8s.io` repo, drain first, `apt-mark` hold and unhold |
| Service account token from a Secret | `kubectl create token <name>` |
| `kubectl kube-apiserver status` | Not a real command. Check the kube-system pods or `crictl ps` |
| `kubectl log` | `kubectl logs` |
| `kubectl exec -it pod bash` | `kubectl exec -it pod -- bash` |
| `kubectl get pod -o wide` for a full copy | `kubectl get pod <name> -o yaml` |
| `kubectl events hpa <name>` | `kubectl events --for hpa/<name>` |
| `echo - n` | `echo -n` |
| `/var/lib/kublet/node.crt` | `/var/lib/kubelet/pki/kubelet.crt` and `kubelet-client-current.pem` |
| Restart openvswitch-switch for NotReady | Does nothing in your lab. containerd and kubelet restarts are what helped |

## Rebuilt or removed

- **YAML:** the PDF had lost every line break and indent in the YAML blocks. They were rebuilt from the text.
- **etcd command:** the `kubectl exec etcd-master` line was cut off in the PDF. It's completed in note 09.
- **Join token:** the real token and hash in the `kubeadm join` example were replaced with placeholders.
- **Duplicates:** repeated sections were merged. That covers etcdctl, init containers, and creating pods, Deployments and Services.
- **Kept as historical:** basic authentication, etcdctl version 2 commands, the v1.20 upgrade commands and the Weave install.
