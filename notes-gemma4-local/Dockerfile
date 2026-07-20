# Use a specific Node version based on requirements
FROM node:20-alpine

# Set working directory inside the container
WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
RUN npm install --omit=dev

# Copy the rest of the application code
COPY src ./src

# Expose the required port
EXPOSE 3000

# Command to run the application
CMD ["npm", "start"]