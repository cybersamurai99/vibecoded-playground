# SKILLS: Build-and-Push Docker Image

Purpose:
This skill instructs the agent to build and push the Docker image after it makes and applies code changes to the project.

When to run:
- After making, testing, and applying code changes in the repository.

Required commands (run from the project directory):

1. Build the arm64 image:
   docker buildx build --platform linux/arm64 -t pi.local:5000/journal-qwen3.6:arm64 .

2. Push the image to the local registry:
   docker push pi.local:5000/journal-qwen3.6:arm64

Guidelines:
- Only run the build and push after changes are applied and any quick tests pass.
- If `buildx` or a specific builder instance is required, prepare the buildx builder ahead of time.
- If the registry is unreachable, abort and report the error rather than retrying indefinitely.

End of skill.
