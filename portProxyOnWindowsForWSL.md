
## get windows IP on wsl
```shell
ip route show | grep -i default | awk '{ print $3}'
```

## run on windows powershell as admin
```powershell
netsh interface portproxy add v4tov4 listenaddress=172.20.128.1 listenport=3900 connectaddress=127.0.0.1 connectport=3900
```