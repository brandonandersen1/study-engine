---
title: "02 kubectl and YAML"
domain: arch
competency: kubectl
---

## At a glance

- **What it is:** kubectl is the command line client for the API server. YAML files describe the objects you want.
- **How it's configured:** `~/.kube/config` holds clusters, users and contexts.
- **Where it fits:** kubectl only talks to the API server on port 6443. It never talks to nodes or etcd directly.
- **Avi AKO and VKS:** you manage AKO objects like HostRule with the same kubectl commands. VKS clusters use kubectl too, after a vSphere login creates your context.
- **Real-world example:** generate YAML with `--dry-run=client -o yaml`, edit it, commit it to Git, then `kubectl apply` it.

## YAML basics

Required fields:

- `apiVersion`: version of the API
- `kind`: type of object
- `metadata`: name, labels and so on
- `spec`: what you want

States:

- Desired state = `spec`
- Observed state = `status`

## Getting help

**Show API versions, short names and kinds**

```bash
kubectl api-resources
```

Explain an object, a field, or everything under it:

**Explain an object and its fields**

```bash
kubectl explain <object>
kubectl explain <object>.<parameter>
kubectl explain pods.spec
kubectl explain <object> --recursive
```

### Reading kubectl api-resources

| Column | Meaning | Why it matters |
| --- | --- | --- |
| NAME | plural resource name | goes in `--resource=` and in RBAC `resources:` |
| SHORTNAMES | abbreviations | `k get deploy`, `k get svc` and `k get cm` save time |
| APIVERSION | group/version | goes in the YAML `apiVersion:` field. Plain `v1` is the core group, written `""` in RBAC `apiGroups` |
| NAMESPACED | true or false | false means cluster scoped, so RBAC needs a ClusterRole and ClusterRoleBinding |
| KIND | object type | goes in the YAML `kind:` field |

**Filter api-resources**

```bash
# resources a Role can grant
kubectl api-resources --namespaced=true

# resources that need a ClusterRole
kubectl api-resources --namespaced=false

# one group only
kubectl api-resources --api-group=apps

# add a VERBS column
kubectl api-resources -o wide

# quick lookup
kubectl api-resources | grep -i deploy

# every group and version the API server serves
kubectl api-versions
```

Common resources:

| Resource | Short | APIVERSION | Namespaced |
| --- | --- | --- | --- |
| pods | po | v1 | true |
| services | svc | v1 | true |
| configmaps | cm | v1 | true |
| secrets |  | v1 | true |
| serviceaccounts | sa | v1 | true |
| persistentvolumeclaims | pvc | v1 | true |
| persistentvolumes | pv | v1 | **false** |
| nodes | no | v1 | **false** |
| namespaces | ns | v1 | **false** |
| endpoints | ep | v1 | true |
| events | ev | v1 | true |
| limitranges | limits | v1 | true |
| resourcequotas | quota | v1 | true |
| replicationcontrollers | rc | v1 | true |
| deployments | deploy | apps/v1 | true |
| replicasets | rs | apps/v1 | true |
| daemonsets | ds | apps/v1 | true |
| statefulsets | sts | apps/v1 | true |
| jobs |  | batch/v1 | true |
| cronjobs | cj | batch/v1 | true |
| horizontalpodautoscalers | hpa | autoscaling/v2 | true |
| ingresses | ing | networking.k8s.io/v1 | true |
| ingressclasses |  | networking.k8s.io/v1 | **false** |
| networkpolicies | netpol | networking.k8s.io/v1 | true |
| poddisruptionbudgets | pdb | policy/v1 | true |
| priorityclasses | pc | scheduling.k8s.io/v1 | **false** |
| storageclasses | sc | storage.k8s.io/v1 | **false** |
| roles, rolebindings |  | rbac.authorization.k8s.io/v1 | true |
| clusterroles, clusterrolebindings |  | rbac.authorization.k8s.io/v1 | **false** |
| certificatesigningrequests | csr | certificates.k8s.io/v1 | **false** |
| customresourcedefinitions | crd, crds | apiextensions.k8s.io/v1 | **false** |
| endpointslices |  | discovery.k8s.io/v1 | true |
| leases |  | coordination.k8s.io/v1 | true |

Exam uses:

- **RBAC:** the group in front of the slash is the `apiGroups` value. Deployments are `apps/v1`, so use `apiGroups: ["apps"]`. Pods are `v1`, so use `apiGroups: [""]`.
- **YAML from scratch:** copy `apiVersion` and `kind` straight from the table.
- **CSRs and PVs are cluster scoped:** no `-n` needed, and only a ClusterRole can grant access to them.

## Command types

### Imperative

Step by step instructions for completing a task. It's like giving your Uber driver turn by turn directions.

**Create objects (imperative)**

```bash
kubectl run --image=nginx nginx
kubectl create deployment --image=nginx nginx
kubectl expose deployment nginx --port 80
```

**Update objects (imperative)**

```bash
kubectl edit deployment nginx
kubectl scale deployment nginx --replicas=5
kubectl set image deployment nginx nginx=nginx:1.18
```

### Declarative

Define the final state and let the system figure it out. It's like giving your Uber driver only the destination.

**Create objects (declarative)**

```bash
kubectl apply -f nginx.yaml
kubectl apply -f /path/to/config.yaml
```

Update objects (edit the file, then apply it again):

**Update objects (declarative)**

```bash
kubectl apply -f nginx.yaml
```

## Generate YAML from a command

- `--dry-run=client` doesn't create the resource. It tells you whether the command is right.
- `-o yaml` prints the definition in YAML.
- Use both together to make a file quickly, then edit it.

**Generate pod, deployment and ClusterRole YAML**

```bash
kubectl run nginx --image=nginx --dry-run=client -o yaml > pod.yaml
kubectl create deployment nginx --image=nginx --dry-run=client -o yaml > nginx-deployment.yaml
kubectl create clusterrole michelle --verb=get --resource=nodes --dry-run=client -o yaml > michelle_rule.yaml
```

Don't forget the `>`. Without it, kubectl reads the filename as an extra argument and fails.

## Namespaces

**Set the default namespace for the current context**

```bash
kubectl config set-context --current --namespace default
```

**Look in all namespaces with `-A`**

```bash
kubectl get pods -A
```

## Get everything, and count things

**Get all resources and count objects**

```bash
kubectl get all
kubectl get all --all-namespaces
kubectl get clusterroles --no-headers | wc -l
```

`kubectl get all` leaves out many types, including ConfigMaps, Secrets, Ingresses, PVCs and RBAC.

## JSONPath

**Get node names**

```bash
kubectl get nodes -o=jsonpath='{.items[*].metadata.name}'
```

**Names and CPU capacity, on separate lines**

```bash
kubectl get nodes -o=jsonpath='{.items[*].metadata.name}{"\n"}{.items[*].status.capacity.cpu}{"\n"}'
```

**Loop over nodes and print CPU capacity**

```bash
kubectl get nodes -o=jsonpath='{range .items[*]}{.metadata.name}{"\t"}{.status.capacity.cpu}{"\n"}{end}'
```

**JSONPath loop explained**

```text
{range .items[*]}           for each node
{.metadata.name} {"\t"}     print the name, then a tab
{.status.capacity.cpu}      print the CPU count
{"\n"}                      go to the next line
{end}                       end of the loop
```

## References

- [kubectl command reference](https://kubernetes.io/docs/reference/generated/kubectl/kubectl-commands)
- [kubectl conventions](https://kubernetes.io/docs/reference/kubectl/conventions/)
