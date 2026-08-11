Run vllm in docker

```shell
docker run --rm --gpus all -p 8000:8000 \
  vllm/vllm-openai:latest \
  Qwen/Qwen3.5-0.8B-Base \
  --gpu-memory-utilization 0.70 \
  --max-model-len 4096 \
  --enforce-eager
  ```

can test with
```shell
curl -X POST http://localhost:8000/v1/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"Qwen/Qwen3.5-0.8B-Base","prompt":"Hello"}'
```