---
title: "13 Custom Resource Definitions (CRDs)"
domain: arch
competency: crds
---

## At a glance

- **What it is:** a CRD adds a new resource type to the Kubernetes API. After that, you use `kubectl` on it like any built-in resource.
- **How it's configured:** `group`, `versions`, `scope` and `names` in the CRD spec.
- **Where it fits:** the objects are stored in etcd. A CRD on its own only stores data. A **controller** (or operator) is what acts on it.
- **Avi AKO and VKS:** AKO installs CRDs such as `hostrules.ako.vmware.com`, `httprules.ako.vmware.com` and `aviinfrasettings.ako.vmware.com`. AKO watches those objects and programs the Avi Controller. VKS clusters are custom resources too.
- **Real-world example:** a security team attaches a WAF policy to a hostname by creating a HostRule, without logging in to Avi.

## The naming rule

**CRD naming rule**

```text
metadata.name  =  <spec.names.plural> . <spec.group>
internals.datasets.kodekloud.com  =  internals  .  datasets.kodekloud.com
```

- When a task gives you the CRD name, split it at the **first dot**. The left side is `plural`, and the rest is `group`.
- The plural goes in the REST URL, and it's what you type in `kubectl get internals`.

## Full example

**CRD manifest (internals.datasets.kodekloud.com)**

```yaml
---
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: internals.datasets.kodekloud.com # plural.group
spec:
  group: datasets.kodekloud.com # required
  versions:
  - name: v1
    served: true # the API answers on this version
    storage: true # exactly one version is stored in etcd
    schema:
      openAPIV3Schema:
        type: object
        properties:
          spec:
            type: object
            properties:
              internalLoad:
                type: string
              range:
                type: integer
              percentage:
                type: string
  scope: Namespaced # or Cluster
  names:
    plural: internals # lowercase plural, used in URLs and kubectl get
    singular: internal # lowercase singular
    kind: Internal # CamelCase, used in YAML kind
    shortNames:
    - int # kubectl get int
```

## Names, compared with a built-in resource

| Field | Built-in example | This CRD |
| --- | --- | --- |
| plural | deployments | internals |
| singular | deployment | internal |
| kind | Deployment | Internal |
| shortNames | deploy | int |
| URL | /apis/apps/v1/namespaces/default/deployments | /apis/datasets.kodekloud.com/v1/namespaces/default/internals |

## Create the CRD, then an object

**Create and inspect a CRD**

```bash
kubectl apply -f /root/crd.yaml
kubectl get crd | grep datasets
kubectl api-resources --api-group=datasets.kodekloud.com
kubectl explain internal.spec
```

**Custom object manifest (internal-space)**

```yaml
apiVersion: datasets.kodekloud.com/v1 # group/version from the CRD
kind: Internal # kind from the CRD
metadata:
  name: internal-space
  namespace: default
spec:
  internalLoad: "high"
  range: 80
  percentage: "50"
```

**Create and list the custom object**

```bash
kubectl create -f custom.yaml
kubectl get internals
kubectl get int
```

## Errors from the lab, and what they meant

| Error | Cause |
| --- | --- |
| `error: Unexpected args: [/root/crd.yaml]` | You left out `-f` |
| `spec.group: Required value` | The `group:` line is missing or indented wrong. It goes directly under `spec:` |
| `must be spec.names.plural+"."+spec.group` | `plural` doesn't match the first part of the name |

## Read a CRD's properties

"What are the properties of the CRD?" means: which fields can go under `spec:` in an object of this type. They're listed under `openAPIV3Schema > Properties > Spec > Properties`.

**Describe the collectors CRD**

```bash
kubectl describe crd collectors.monitoring.controller
```

**Collectors CRD schema (output)**

```text
Schema:
  openAPIV3Schema:
    Properties:        <- outer level: only says the object has a "spec"
      Spec:
        Properties:    <- the answer: Image (string), Name (string), Replicas (integer)
```

Answer: **image, name, replicas**. `describe` capitalizes the names, but the real fields are lowercase.

**View CRD fields quickly**

```bash
kubectl explain collector.spec
kubectl get crd collectors.monitoring.controller -o yaml | grep -A15 openAPIV3Schema
```

**Collector object manifest (my-collector)**

```yaml
apiVersion: monitoring.controller/v1
kind: Collector
metadata:
  name: my-collector
spec:
  image: some-image
  name: my-name
  replicas: 3
```

On your lab, this shows which Avi settings a HostRule can change:

**View HostRule fields**

```bash
kubectl explain hostrule.spec
```
