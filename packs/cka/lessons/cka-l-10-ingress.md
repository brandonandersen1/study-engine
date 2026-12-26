---
title: "10 Ingress"
domain: networking
competency: ingress
---

## At a glance

- **What it is:** rules that route HTTP and HTTPS traffic to Services by hostname and path.
- **How it's configured:** an Ingress object holds the rules. An Ingress **controller** does the work. Without a controller, the object does nothing.
- **Where it fits:** at the edge of the cluster, in front of your Services.
- **Avi AKO and VKS:** AKO is the Ingress controller in your lab (IngressClass `avi-lb`). It turns each Ingress into Avi virtual services, pools and rules. It ignores `nginx.ingress.kubernetes.io` annotations and uses its own custom resources, like HostRule and HTTPRule.
- **Real-world example:** one VIP serves `shop.example.com/pay` and `shop.example.com/cart`, with each path going to a different Service.

**Ingress NGINX is retired.** The Kubernetes project stopped maintaining it in March 2026, with no more fixes or security updates. The NGINX examples here are useful for labs. For new clusters, use another controller (like AKO) or Gateway API.

## Find Ingress resources

**Find Ingress resources**

```bash
kubectl get ingress --all-namespaces
kubectl describe ingress <name> -n <namespace>
kubectl get ingressclass
```

## Create an Ingress with rewrite-target

**Ingress with rewrite-target (test-ingress)**

```yaml
---
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: test-ingress
  namespace: critical-space
  annotations:
    nginx.ingress.kubernetes.io/rewrite-target: /
    nginx.ingress.kubernetes.io/ssl-redirect: "false"
spec:
  ingressClassName: nginx
  rules:
  - http:
      paths:
      - path: /pay
        pathType: Prefix
        backend:
          service:
            name: pay-service
            port:
              number: 8282
```

**Create the same Ingress from the command line**

```bash
kubectl create ingress test-ingress -n critical-space --class=nginx --rule="/pay*=pay-service:8282" --annotation="nginx.ingress.kubernetes.io/rewrite-target=/"
```

## What rewrite-target does

Say you have two apps:

- The `watch` app shows the video streaming page at `http://<watch-service>:<port>/`
- The `wear` app shows the apparel page at `http://<wear-service>:<port>/`

You want users to reach them by path. The apps themselves don't know about `/watch` or `/wear`.

**What you want:**

**Routing with rewrite-target**

```text
http://<ingress-service>:<ingress-port>/watch  -->  http://<watch-service>:<port>/
http://<ingress-service>:<ingress-port>/wear   -->  http://<wear-service>:<port>/
```

**What happens without rewrite-target:**

**Routing without rewrite-target**

```text
http://<ingress-service>:<ingress-port>/watch  -->  http://<watch-service>:<port>/watch
http://<ingress-service>:<ingress-port>/wear   -->  http://<wear-service>:<port>/wear
```

The apps don't have those paths, so they return a **404 not found**.

rewrite-target fixes this. It replaces the path under `rules > http > paths > path` with the value you give it, like search and replace:

**Rewrite logic**

```text
replace(path, rewrite-target)
replace("/pay", "/")
```

### Keep the rest of the path

Use a capture group to keep whatever comes after the prefix:

**Regex rewrite logic**

```text
replace("/something(/|$)(.*)", "/$2")
```

**Ingress with a regex rewrite (rewrite)**

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  annotations:
    nginx.ingress.kubernetes.io/use-regex: "true"
    nginx.ingress.kubernetes.io/rewrite-target: /$2
  name: rewrite
  namespace: default
spec:
  ingressClassName: nginx
  rules:
  - host: rewrite.bar.com
    http:
      paths:
      - path: /something(/|$)(.*)
        pathType: ImplementationSpecific
        backend:
          service:
            name: http-svc
            port:
              number: 80
```

For example, `rewrite.bar.com/something/new` becomes `/new` at the app.

## Ingress controller components

| Object | Name | Job |
| --- | --- | --- |
| Namespace | ingress-space | holds everything below |
| Deployment | ingress-controller | runs the controller |
| Service | ingress | exposes the controller |
| ConfigMap | nginx-configuration | controller settings |
| ServiceAccount | ingress-serviceaccount | the controller's identity |
| Role and RoleBinding | ingress-role, ingress-role-binding | namespace permissions |
| ClusterRole and ClusterRoleBinding | ingress-clusterrole, ingress-clusterrole-binding | cluster permissions |

The Deployment runs the controller. A Service exposes it, a ConfigMap holds its settings, and a ServiceAccount with Roles lets it watch the API server.

## Create an Ingress controller (NGINX, from the lab)

The original image, version 0.21.0, is very old and won't work with current Kubernetes. Use this to understand the pieces, not to deploy.

**Ingress NGINX controller Deployment**

```yaml
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: ingress-controller
  namespace: ingress-space
spec:
  replicas: 1
  selector:
    matchLabels:
      name: nginx-ingress
  template:
    metadata:
      labels:
        name: nginx-ingress
    spec:
      serviceAccountName: ingress-serviceaccount
      containers:
      - name: nginx-ingress-controller
        image: quay.io/kubernetes-ingress-controller/nginx-ingress-controller:0.21.0
        args:
        - /nginx-ingress-controller
        - --configmap=$(POD_NAMESPACE)/nginx-configuration
        - --default-backend-service=app-space/default-http-backend
        env:
        - name: POD_NAME
          valueFrom:
            fieldRef:
              fieldPath: metadata.name
        - name: POD_NAMESPACE
          valueFrom:
            fieldRef:
              fieldPath: metadata.namespace
        ports:
        - name: http
          containerPort: 80
        - name: https
          containerPort: 443
```

The Service that exposes this controller is in **08 Networking**, under Service YAML.

## References

- [Ingress NGINX retirement announcement](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/)
- [Ingress NGINX examples](https://kubernetes.github.io/ingress-nginx/examples/)
- [Rewrite example](https://kubernetes.github.io/ingress-nginx/examples/rewrite/)
