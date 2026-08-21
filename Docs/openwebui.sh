docker run -d -p 3000:8080 \
  -e OPENAI_API_BASE_URL=http://host.docker.internal:1234/v1 \
  -e OPENAI_API_KEY=dummy \
  -v open-webui:/app/backend/data \
  --name open-webui \
  --restart always \
  openwebui/open-webui