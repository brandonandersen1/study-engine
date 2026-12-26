---
title: "07 Security"
domain: arch
competency: rbac
---

## At a glance

- **What it is:** who can log in (certificates and tokens), what they can do (RBAC), and what a container can do on its node (security contexts).
- **How it's configured:** certificates in `/etc/kubernetes/pki`, Role and RoleBinding objects, and `securityContext` in the pod spec.
- **Where it fits:** the API server checks every request in order: authentication, authorization, then admission control.
- **Avi AKO and VKS:** AKO runs with a ServiceAccount and a ClusterRole so it can read Services, Ingresses and Secrets. VKS users log in through vSphere, and RBAC decides what they can do.
- **Real-world example:** a new developer gets a signed certificate, and a RoleBinding that lets them work only in the `dev` namespace.

## Certificates

### Find the files in use

API server certificate and key, in `/etc/kubernetes/manifests/kube-apiserver.yaml`:

**API server certificate and key flags**

```yaml
- --tls-cert-file=/etc/kubernetes/pki/apiserver.crt
- --tls-private-key-file=/etc/kubernetes/pki/apiserver.key
```

**API server CA flags**

```yaml
- --client-ca-file=/etc/kubernetes/pki/ca.crt
- --etcd-cafile=/etc/kubernetes/pki/etcd/ca.crt
```

- `--client-ca-file` checks client certificates.
- `--etcd-cafile` is what the API server uses to trust etcd.
- `--trusted-ca-file` is an **etcd** flag. Look for it in `etcd.yaml`.

**Find certificate flags in the API server manifest**

```bash
grep -E "cert|key|ca" /etc/kubernetes/manifests/kube-apiserver.yaml
```

### Look at certificate details

**View certificate details**

```bash
openssl x509 -in /etc/kubernetes/pki/apiserver.crt -text -noout
```

### Certificate health check

Check each certificate for four things:

1. CN, SANs and O are correct.
2. It isn't expired.
3. It was issued by the right CA.
4. The manifest flags point at the right file.

**Check and renew certificates**

```bash
openssl x509 -in /etc/kubernetes/pki/apiserver.crt -noout -subject -issuer -enddate -ext subjectAltName
sudo kubeadm certs check-expiration
sudo kubeadm certs renew all
```

After a renewal, restart the control plane static pods so they load the new certificates.

Reference: [Mumshad's certificate checker spreadsheet](https://github.com/mmumshad/kubernetes-the-hard-way/tree/master/tools)

## Certificate Signing Requests (CSR)

A CSR object asks the cluster CA to sign a user's certificate. This is how you give a new person their own login.

**1. The user creates a private key and a CSR file** (CN = user name, O = group)

**Create a private key and CSR**

```bash
openssl genrsa -out akshay.key 2048
openssl req -new -key akshay.key -subj "/CN=akshay" -out akshay.csr
```

**2. Base64 encode the CSR as one line**

```bash
cat akshay.csr | base64 -w 0
```

`-w 0` turns off line wrapping. The `request` field must be one unbroken line.

**3. Save as akshay-csr.yaml**

```yaml
---
apiVersion: certificates.k8s.io/v1
kind: CertificateSigningRequest
metadata:
  name: akshay
spec:
  groups:
  - system:authenticated
  request: <Paste the base64 encoded value of the CSR file>
  signerName: kubernetes.io/kube-apiserver-client
  usages:
  - client auth
```

**4. Create it**

```bash
kubectl apply -f akshay-csr.yaml
```

**5. Check, approve or deny**

```bash
# CONDITION shows Pending
kubectl get csr

# inspect spec.groups and usages before approving
kubectl get csr agent-smith -o yaml

kubectl certificate approve akshay

# reject a request, then remove it
kubectl certificate deny agent-smith
kubectl delete csr agent-smith
```

**6. Get the signed certificate**

```bash
kubectl get csr akshay -o jsonpath='{.status.certificate}' | base64 -d > akshay.crt
```

**7. (Optional) Add the user to a kubeconfig**

```bash
kubectl config set-credentials akshay --client-key=akshay.key --client-certificate=akshay.crt --embed-certs=true
kubectl config set-context akshay --cluster=kubernetes --user=akshay
```

The user can authenticate now, but can't do anything until a Role or ClusterRole is bound to `akshay`.

Notes:

- `signerName: kubernetes.io/kube-apiserver-client` plus `usages: client auth` means a user certificate for logging in to the API server.
- Optional: `expirationSeconds: 86400` sets the certificate lifetime (here, 1 day).
- `spec.groups` and `spec.username` are filled in by the API server from whoever submits the CSR. The user's group comes from **O=** in the CSR, not from the YAML.
- **Exam trap:** inspect before approving. A request asking for `system:masters` (cluster admin) should be denied. That's the agent-smith lab.
- The kube-controller-manager signs approved CSRs, using `--cluster-signing-cert-file` and `--cluster-signing-key-file` (the cluster CA, `ca.crt` and `ca.key`).

## Roles and RoleBindings (RBAC)

- **Role and RoleBinding:** one namespace.
- **ClusterRole and ClusterRoleBinding:** the whole cluster.
- A RoleBinding can point at a ClusterRole, but it only grants access inside the RoleBinding's namespace.

**Create Roles, ClusterRoles and bindings**

```bash
kubectl create role developer --verb=get,list,create --resource=pods -n dev
kubectl create rolebinding dev-jane --role=developer --user=jane -n dev
kubectl create clusterrole michelle-nodes --verb=get,list --resource=nodes
kubectl create clusterrolebinding michelle-nodes --clusterrole=michelle-nodes --user=michelle
kubectl create rolebinding rb --role=developer --serviceaccount=dev:build-bot -n dev
```

**Role and RoleBinding manifest (pod-reader)**

```yaml
---
kind: Role
apiVersion: rbac.authorization.k8s.io/v1
metadata:
  namespace: default
  name: pod-reader
rules:
- apiGroups: [""] # "" indicates the core API group
  resources: ["pods"]
  verbs: ["get", "watch", "list"]
---
# This role binding allows "user1" to read pods in the "default" namespace.
kind: RoleBinding
apiVersion: rbac.authorization.k8s.io/v1
metadata:
  name: read-pods
  namespace: default
subjects:
- kind: User
  name: user1 # Name is case sensitive
  apiGroup: rbac.authorization.k8s.io
roleRef:
  kind: Role # this must be Role or ClusterRole
  name: pod-reader # this must match the name of the Role or ClusterRole you wish to bind to
  apiGroup: rbac.authorization.k8s.io
```

### Check permissions

**Check permissions with auth can-i**

```bash
kubectl auth can-i create deployments
kubectl auth can-i delete nodes
kubectl auth can-i create deployments --as dev-user
kubectl auth can-i delete nodes --as dev-user
kubectl auth can-i list nodes --as michelle
kubectl auth can-i --list --as jane -n dev
```

## Service accounts

Identities for pods and automation, not people.

**Create and list service accounts**

```bash
kubectl create serviceaccount dashboard-sa
kubectl get serviceaccount
```

**Get a token (v1.24 and later)**

```bash
kubectl create token dashboard-sa
```

Older clusters created a token Secret automatically. This also works for a Secret you made yourself:

**View a service account token Secret**

```bash
kubectl describe secret <token-name>
kubectl describe secret dashboard-sa-token-xh6gj
```

**Test the token**

```bash
curl https://x.x.x.x:6443/api --insecure --header "Authorization: Bearer <paste token string>"
```

## Security contexts

A security context sets **which Linux user a container runs as** and what it's allowed to do. Without one, most images run as **root**.

**Check which user a container runs as**

```bash
kubectl exec ubuntu-sleeper -- whoami
kubectl exec ubuntu-sleeper -- id
```

**Default user in a container (output)**

```text
root
uid=0(root) gid=0(root) groups=0(root)
```

**Pod that runs as a specific user (ubuntu-sleeper)**

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: ubuntu-sleeper
spec:
  securityContext: # pod level: applies to every container
    runAsUser: 1010
  containers:
  - name: ubuntu
    image: ubuntu
    command: ["sleep", "4800"]
    securityContext: # container level: overrides the pod level
      runAsUser: 1002
      capabilities:
        add: ["SYS_TIME", "NET_ADMIN"]
```

After this, `id` shows uid 1002, not root. `whoami` may fail, because the image has no name for that user.

### Pod level or container level

| Field | Pod level | Container level |
| --- | --- | --- |
| runAsUser, runAsGroup, runAsNonRoot, seccompProfile | yes | yes |
| fsGroup | yes | **no** |
| capabilities, privileged, allowPrivilegeEscalation, readOnlyRootFilesystem | **no** | yes |

- If both levels set the same field, the **container level wins**.
- Putting `capabilities` under the pod spec is a common exam mistake.

### Change a running pod

You can't edit a security context on a running pod. Export, edit and replace:

**Replace a pod to change its security context**

```bash
kubectl get pod ubuntu-sleeper -o yaml > sleeper.yaml
vi sleeper.yaml
kubectl replace --force -f sleeper.yaml
```

### Other fields to know

- `runAsNonRoot: true`: the container won't start if the image would run as root.
- `fsGroup: 2000`: supported mounted volumes are owned by group 2000.
- `allowPrivilegeEscalation: false`: a process can't gain more privileges than its parent.
- `readOnlyRootFilesystem: true`: the container can't write to its own filesystem.
- `privileged: true`: full access to the host. Avoid it.

## Admission plugins

**Check which admission plugins the API server uses**

```bash
ps -ef | grep kube-apiserver | grep admission-plugins
```

## Basic authentication (historical)

**Removed in v1.19.** Kept for reference only. Use certificates or tokens instead.

1. Create a file with user details at `/tmp/users/user-details.csv`:

**user-details.csv**

```text
# User File Contents
password123,user1,u0001
password123,user2,u0002
password123,user3,u0003
password123,user4,u0004
password123,user5,u0005
```

1. Edit the kube-apiserver static pod to mount the file, at `/etc/kubernetes/manifests/kube-apiserver.yaml`:

**kube-apiserver pod with the user file mounted**

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: kube-apiserver
  namespace: kube-system
spec:
  containers:
  - command:
    - kube-apiserver
      # <content hidden>
    image: k8s.gcr.io/kube-apiserver-amd64:v1.11.3
    name: kube-apiserver
    volumeMounts:
    - mountPath: /tmp/users
      name: usr-details
      readOnly: true
  volumes:
  - hostPath:
      path: /tmp/users
      type: DirectoryOrCreate
    name: usr-details
```

1. Add the basic auth file to the startup options:

**kube-apiserver pod with the basic auth flag**

```yaml
apiVersion: v1
kind: Pod
metadata:
  creationTimestamp: null
  name: kube-apiserver
  namespace: kube-system
spec:
  containers:
  - command:
    - kube-apiserver
    - --authorization-mode=Node,RBAC
      # <content hidden>
    - --basic-auth-file=/tmp/users/user-details.csv
```

1. Create the Role and RoleBinding for the users. Use the `pod-reader` YAML in the RBAC section above.

1. Authenticate with the user's credentials:

**Log in with basic auth**

```bash
curl -v -k https://localhost:6443/api/v1/pods -u "user1:password123"
```
