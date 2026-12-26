---
title: "06 Configuration and Storage"
domain: storage
competency: persistent-volumes
---

## At a glance

- **What it is:** ConfigMaps and Secrets keep settings out of the image. PersistentVolumes keep data after a pod is gone.
- **How it's configured:** `envFrom`, `valueFrom` or volume mounts in the pod spec.
- **Where it fits:** the kubelet reads the values from the API server and gives them to the container. CSI drivers attach the storage.
- **Avi AKO and VKS:** AKO keeps its own settings in the `avi-k8s-config` ConfigMap and its controller login in a Secret, both in `avi-system`. AKO also reads TLS Secrets to load certificates onto virtual services. VKS uses the vSphere CSI driver for volumes.
- **Real-world example:** the same image runs in dev and prod, with a different ConfigMap and Secret in each namespace.

## ConfigMaps

ConfigMaps inject configuration data into application pods. They separate configuration from the image, which keeps containerized applications portable.

**Create a ConfigMap**

```bash
kubectl create configmap webapp-config-map --from-literal=APP_COLOR=darkblue
```

Use it in a pod (ConfigMap name: webapp-config-map):

**Pod that loads a ConfigMap (webapp-color)**

```yaml
---
apiVersion: v1
kind: Pod
metadata:
  labels:
    name: webapp-color
  name: webapp-color
  namespace: default
spec:
  containers:
  - envFrom:
    - configMapRef:
        name: webapp-config-map
    image: kodekloud/webapp-color
    name: webapp-color
```

Pods don't pick up changes to environment variables on their own. Restart them after you change the ConfigMap.

## Secrets

Base64 is encoding, not encryption. Anyone who can read the Secret can decode it, so limit access with RBAC and turn on encryption at rest.

### Create

**Create a generic Secret (format)**

```bash
kubectl create secret generic app-secret --from-literal=<key>=<value>
```

**Create a Secret with three values (db-secret)**

```bash
kubectl create secret generic db-secret --from-literal=DB_Host=sql01 --from-literal=DB_User=root --from-literal=DB_Password=password123
```

**Create a TLS Secret (webhook-server-tls)**

```bash
kubectl -n webhook-demo create secret tls webhook-server-tls --cert "/root/keys/webhook-server-tls.crt" --key "/root/keys/webhook-server-tls.key"
```

### Encode and decode on a Linux host

**Encode and decode a string**

```bash
echo -n "string" | base64
echo -n "<encoded-string>" | base64 --decode
```

The `-n` matters. Without it, a newline gets encoded into the value.

**Read one value from a Secret**

```bash
kubectl get secret db-secret -o jsonpath='{.data.DB_Password}' | base64 --decode
```

### Use it in a pod

**Pod that loads a Secret (webapp-pod)**

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: webapp-pod
  labels:
    name: webapp-pod
  namespace: default
spec:
  containers:
  - name: webapp
    image: kodekloud/simple-webapp-mysql
    imagePullPolicy: Always
    envFrom:
    - secretRef:
        name: db-secret
```

## PersistentVolumes and PersistentVolumeClaims

- **PersistentVolume (PV):** a piece of storage in the cluster.
- **PersistentVolumeClaim (PVC):** a request for storage. Pods use the PVC, not the PV.
- **StorageClass:** creates PVs on demand when a PVC asks for one.

For a PVC to bind to a PV:

- **Access modes must match.**
- The PV must be at least as big as the request.
- The `storageClassName` must match.

| Access mode | Short | Meaning |
| --- | --- | --- |
| ReadWriteOnce | RWO | read and write from one node |
| ReadOnlyMany | ROX | read only from many nodes |
| ReadWriteMany | RWX | read and write from many nodes |
| ReadWriteOncePod | RWOP | read and write from one pod |

**PV, PVC and pod (pv-log, claim-log, log-pod)**

```yaml
---
apiVersion: v1
kind: PersistentVolume
metadata:
  name: pv-log
spec:
  capacity:
    storage: 1Gi
  accessModes:
  - ReadWriteOnce
  storageClassName: manual
  hostPath:
    path: /pv/log
---
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: claim-log
spec:
  accessModes:
  - ReadWriteOnce
  storageClassName: manual
  resources:
    requests:
      storage: 500Mi
---
apiVersion: v1
kind: Pod
metadata:
  name: log-pod
spec:
  containers:
  - name: app
    image: nginx
    volumeMounts:
    - name: logs
      mountPath: /log
  volumes:
  - name: logs
    persistentVolumeClaim:
      claimName: claim-log
```

**Check PV and PVC binding**

```bash
kubectl get pv,pvc
kubectl describe pvc claim-log
```

## StorageClasses

A StorageClass describes a type of storage. `provisioner` says what creates the volumes, and `volumeBindingMode` says when a PVC binds.

**StorageClass with delayed binding (delayed-volume-sc)**

```yaml
---
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: delayed-volume-sc
provisioner: kubernetes.io/no-provisioner
volumeBindingMode: WaitForFirstConsumer
```

- `kubernetes.io/no-provisioner`: nothing creates PVs for you. You create them by hand. This is typical for local volumes.
- `WaitForFirstConsumer`: the PVC stays **Pending** until a pod uses it. The scheduler picks the node first, so the volume and the pod end up in the same place.
- `Immediate` is the default. The PVC binds right away, before any pod exists.
- **Exam trap:** a Pending PVC with the event "waiting for first consumer to be created before binding" isn't broken. Create the pod that uses it.
- **VKS:** the provisioner is the vSphere CSI driver, `csi.vsphere.vmware.com`, which creates volumes on demand.

**PVC that uses delayed-volume-sc**

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: local-claim
spec:
  accessModes:
  - ReadWriteOnce
  storageClassName: delayed-volume-sc
  resources:
    requests:
      storage: 500Mi
```

**Check StorageClasses and binding mode**

```bash
kubectl get storageclass
kubectl describe sc delayed-volume-sc
kubectl describe pvc local-claim
```
