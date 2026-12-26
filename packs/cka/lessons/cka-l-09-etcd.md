---
title: "09 etcd Backup and Restore"
domain: arch
competency: etcd-backup
---

## At a glance

- **What it is:** the key value database that stores all cluster state. Lose it without a backup, and you lose the cluster's configuration.
- **How it's configured:** a static pod at `/etc/kubernetes/manifests/etcd.yaml`. Data lives in `/var/lib/etcd`.
- **Where it fits:** only the API server talks to it, on port 2379 with TLS. In a multi-node control plane, the members talk to each other on port 2380.
- **Avi AKO and VKS:** AKO's custom resources (like HostRule) are stored in etcd, so a snapshot includes them. The Avi Controller has its own separate backup.
- **Real-world example:** take a snapshot right before every cluster upgrade.

## Find the endpoint and certificates

**Find the etcd endpoint and certificates**

```bash
grep -E "file|url" /etc/kubernetes/manifests/etcd.yaml
```

| etcd.yaml flag | etcdctl option | Usual value |
| --- | --- | --- |
| `--listen-client-urls` | `--endpoints` | `https://127.0.0.1:2379` |
| `--trusted-ca-file` | `--cacert` | `/etc/kubernetes/pki/etcd/ca.crt` |
| `--cert-file` | `--cert` | `/etc/kubernetes/pki/etcd/server.crt` |
| `--key-file` | `--key` | `/etc/kubernetes/pki/etcd/server.key` |

Don't confuse these with the cluster CA (`/etc/kubernetes/pki/ca.crt`) or the API server's etcd client certificate (`/etc/kubernetes/pki/apiserver-etcd-client.crt`).

What each etcdctl option does:

- `--cacert`: verifies the server's certificate using this CA bundle.
- `--cert`: identifies the client using this certificate file.
- `--key`: identifies the client using this key file.
- `--endpoints`: where etcd is listening. The default is 127.0.0.1:2379, because etcd runs on the control plane node.

## Back up

**Take an etcd snapshot**

```bash
ETCDCTL_API=3 etcdctl --endpoints=https://127.0.0.1:2379 \
--cacert=/etc/kubernetes/pki/etcd/ca.crt \
--cert=/etc/kubernetes/pki/etcd/server.crt \
--key=/etc/kubernetes/pki/etcd/server.key \
snapshot save /opt/snapshot-pre-boot.db
```

**Check the snapshot**

```bash
etcdutl snapshot status /opt/snapshot-pre-boot.db -w table
```

## Restore

**1. Restore to a new directory.** From etcd 3.6, only `etcdutl` can restore:

**Restore a snapshot with etcdutl**

```bash
etcdutl snapshot restore /opt/snapshot-pre-boot.db --data-dir /var/lib/etcd-from-backup
```

**Restore a snapshot with etcdctl (etcd 3.5 and older)**

```bash
ETCDCTL_API=3 etcdctl --data-dir /var/lib/etcd-from-backup \
snapshot restore /opt/snapshot-pre-boot.db
```

You're restoring to a different directory on the same server where you took the backup, so `--data-dir` is the only required option.

**2. Point etcd at the new directory.** Edit `/etc/kubernetes/manifests/etcd.yaml` and change the hostPath:

**etcd data volume in etcd.yaml**

```yaml
volumes:
- hostPath:
    path: /var/lib/etcd-from-backup
    type: DirectoryOrCreate
  name: etcd-data
```

**3. Wait for etcd and the API server to come back**, then check:

**Check etcd and the cluster after a restore**

```bash
sudo crictl ps | grep etcd
kubectl get pods -A
```

## Back up resource configs

**Export resource configs to YAML**

```bash
kubectl get all --all-namespaces -o yaml > all-deploy-services.yaml
```

This misses ConfigMaps, Secrets, Ingresses, PVCs, RBAC and custom resources. It doesn't replace an etcd snapshot.

## Logs and version

**View etcd logs**

```bash
kubectl -n kube-system get pods | grep etcd
kubectl logs etcd-controlplane -n kube-system
```

The pod name is `etcd-<node-name>`, not just `etcd`.

**Show the etcd image and version**

```bash
kubectl describe pod etcd-controlplane -n kube-system | grep Image:
```

**View etcd logs with crictl**

```bash
sudo crictl ps -a | grep etcd
sudo crictl logs <container-id>
```

## The etcdctl tool

etcdctl is the command line client for etcd. For help with any subcommand, use `-h`:

**etcdctl version and help**

```bash
etcdctl version
etcdctl snapshot save -h
etcdutl snapshot restore -h
```

### API versions

- etcd has two API versions, and their commands are different.
- **Version 3 has been the default since etcd 3.4.** On older versions, set it yourself:

**Set the etcdctl API version**

```bash
export ETCDCTL_API=3
```

```text
$ export ETCDCTL_API=3
$ etcdctl version
etcdctl version: 3.3.13
API version: 3.3
```

**etcdctl version 3 commands**

```bash
etcdctl snapshot save
etcdctl endpoint health
etcdctl get
etcdctl put
```

**etcdctl version 2 commands (historical)**

```bash
etcdctl backup
etcdctl cluster-health
etcdctl mk
etcdctl mkdir
etcdctl set
```

### Run etcdctl inside the etcd pod

**List the first 10 etcd keys**

```bash
kubectl -n kube-system exec etcd-controlplane -- etcdctl \
--endpoints=https://127.0.0.1:2379 \
--cacert=/etc/kubernetes/pki/etcd/ca.crt \
--cert=/etc/kubernetes/pki/etcd/server.crt \
--key=/etc/kubernetes/pki/etcd/server.key \
get / --prefix --keys-only --limit=10
```

## References

- [etcd on GitHub](https://github.com/etcd-io/etcd)
- [etcd disaster recovery](https://etcd.io/docs/latest/op-guide/recovery/)
