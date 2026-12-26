---
title: "03 Pods and Containers"
domain: workloads
competency: pods
---

## At a glance

- **What it is:** a pod is the smallest thing Kubernetes runs. It holds one or more containers that share an IP and storage.
- **How it's configured:** `spec.containers` in YAML, or `kubectl run`. Usually a Deployment creates pods for you.
- **Where it fits:** the scheduler assigns the pod to a node, the kubelet starts it, and the CNI gives it an IP.
- **Avi AKO and VKS:** in ClusterIP and NodePortLocal modes, AKO adds each pod to an Avi pool as its own member. VKS clusters run pods the same way as any other cluster.
- **Real-world example:** a web app pod with an init container that waits for the database and a sidecar that ships logs.

## List and inspect

**List and inspect pods**

```bash
kubectl get pod
kubectl get pod -o wide
kubectl get pod <name> -o yaml
kubectl describe pod <name>
kubectl get pod -l key=value
kubectl get pods --selector env=dev
kubectl get pods --show-labels
```

- `-o wide` adds the pod IP and node.
- `-o yaml` returns the full copy of the pod from the cluster store.

## Create

**Create a pod, with or without a port**

```bash
kubectl run nginx --image=nginx
kubectl run nginx --image=nginx --port=80
```

**Create with labels**

```bash
kubectl run messaging --image=redis:alpine --labels='tier=msg'
```

**Create a YAML template, then create the pod from it**

```bash
kubectl run <pod-name> --image=<image> --dry-run=client -o yaml > pod-definition.yaml
kubectl apply -f pod-definition.yaml
```

**Print the manifest without saving it**

```bash
kubectl run nginx --image=nginx --port=80 --dry-run=client -o yaml
```

**Save the YAML of an existing pod**

```bash
kubectl get pod <name> -o yaml > <name>.yaml
```

## Labels

**Label a pod**

```bash
kubectl label pods <pod-name> key=value
```

## Edit

**Edit a running pod**

```bash
kubectl edit pod <name>
```

Most fields can't change on a running pod. If the edit is refused, kubectl saves your version in `/tmp`. Force replace it, which deletes and recreates the pod:

**Force replace a pod**

```bash
kubectl replace -f /tmp/kubectl-edit-xxxx.yaml --force
```

## Delete

**Delete pods**

```bash
kubectl delete pod mywebserver
kubectl delete pod --all
kubectl delete -f config.yaml
```

## Run commands inside a pod

The `--` separates kubectl's options from the command you want to run.

**Open a shell in a pod or container**

```bash
kubectl exec -it <pod-name> -- bash
kubectl exec -it <pod-name> -c <container-name> -- bash
```

**Open a shell in a container without bash**

```bash
kubectl exec -it <pod-name> -- sh
```

Run one command, such as reading a log or listing files:

**Run one command in a pod**

```bash
kubectl -n elastic-stack exec -it app -- cat /log/app.log
kubectl exec -it mywebserver -- ls -l /
```

**Run nslookup and save the output to a file**

```bash
kubectl exec hr -- nslookup mysql.payroll > /root/CKA/nslookup.out
```

## Logs

**View pod logs**

```bash
kubectl logs <pod-name>
kubectl logs -f <pod-name>
kubectl logs <pod-name> -c <container-name>
kubectl logs <pod-name> --previous
```

`--previous` shows logs from the last crashed container.

## Events

**View events**

```bash
kubectl get events
kubectl get events -o wide
kubectl events --for pod/<pod-name>
kubectl events --for hpa/nginx-deployment | grep -i "FailedGetResourceMetric"
```

## Static pods

- The kubelet runs these from files on the node, without the API server or scheduler.
- You can spot them by the node name at the end. Example: `kube-apiserver-controlplane`.

**Default static pod path**

```text
/etc/kubernetes/manifests/
```

**Confirm the path in the kubelet config file**

```bash
ps -aux | grep kubelet | grep -- --config
grep staticPodPath /var/lib/kubelet/config.yaml
```

**Create a static pod that sleeps**

```bash
kubectl run static-busybox --restart=Never --image=busybox --dry-run=client -o yaml --command -- sleep 1000 > /etc/kubernetes/manifests/static-busybox.yaml
```

### Stop a control plane component

Control plane components are static pods. Move the manifest out to stop one, and move it back to start it.

**Stop and start the API server static pod**

```bash
sudo mv /etc/kubernetes/manifests/kube-apiserver.yaml /tmp/
sudo mv /tmp/kube-apiserver.yaml /etc/kubernetes/manifests/
```

`kubectl delete pod` and `crictl stop` don't work, because the kubelet just restarts the component.

## Multi-container pods

Every main container is expected to run for the life of the pod. For example, a web app and a logging agent in one pod should both stay up.

**How restarts work:** if one main container exits and `restartPolicy` is `Always` or `OnFailure`, the kubelet restarts **that container**. The other containers keep running, and the pod keeps its IP. The RESTARTS column in `kubectl get pod` counts container restarts.

## Init containers

Sometimes a process should run to completion before the main app starts. Examples:

- A script that pulls code or binaries from a repository.
- A script that waits for an external service, like a database.

How they work:

- They go in the `initContainers` section of the pod spec.
- They run **one at a time, in order**. Each must exit 0 before the next one starts.
- When all of them finish, the main containers start.
- If one fails, the kubelet retries it until it succeeds. With `restartPolicy: Never`, the pod fails instead.
- If the whole pod is restarted, all init containers run again.

One init container that pulls code (the shared volume makes the code visible to the app):

**Pod with an init container that clones code**

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: myapp-pod
  labels:
    app: myapp
spec:
  volumes:
  - name: code
    emptyDir: {}
  initContainers:
  - name: init-myservice
    image: alpine/git
    command: ['sh', '-c', 'git clone <some-repository> /code']
    volumeMounts:
    - name: code
      mountPath: /code
  containers:
  - name: myapp-container
    image: busybox:1.28
    command: ['sh', '-c', 'echo The app is running! && sleep 3600']
    volumeMounts:
    - name: code
      mountPath: /code
```

**Pod with two init containers that wait for services**

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: myapp-pod
  labels:
    app: myapp
spec:
  initContainers:
  - name: init-myservice
    image: busybox:1.31
    command: ["sh", "-c", "until nslookup myservice; do echo waiting for myservice; sleep 2; done;"]
  - name: init-mydb
    image: busybox:1.31
    command: ["sh", "-c", "until nslookup mydb; do echo waiting for mydb; sleep 2; done;"]
  containers:
  - name: myapp-container
    image: busybox:1.28
    command: ["sh", "-c", "echo The app is running! && sleep 3600"]
```

## Native sidecar containers

A sidecar is an init container with `restartPolicy: Always`. This has been on by default since v1.29 and stable since v1.33.

- Starts before the main containers.
- Runs alongside them.
- Shuts down after they finish.

**Pod with a native sidecar**

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: sidecar-example
spec:
  initContainers:
  - name: sidecar-logger
    image: busybox:1.31
    restartPolicy: Always
    command: ["sh", "-c", "while true; do echo Sidecar running; sleep 10; done"]
  containers:
  - name: main-app
    image: busybox:1.31
    command: ["sh", "-c", "echo Main app starting; sleep 60"]
```

In this example:

- `sidecar-logger` is listed under `initContainers` but behaves like a sidecar.
- `restartPolicy: Always` keeps it alive for the whole pod lifecycle.
- Kubernetes starts the sidecar first, waits for it to start (and for its startup probe, if it has one), then starts the main app.

## The EXPOSE instruction (Dockerfile)

- Documents which ports the container listens on at runtime. It doesn't publish the port.
- `containerPort` in a pod spec works the same way: it's information only.

## References

- [Init containers](https://kubernetes.io/docs/concepts/workloads/pods/init-containers/)
- [Native sidecar containers](https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/)
