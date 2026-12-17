sudo docker run -p 9000:9000 -p 9001:9001 \
  pgsty/minio:RELEASE.2026-08-04T00-00-00Z \
  server /data --console-address ":9001"
