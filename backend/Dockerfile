FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --production

COPY . .

# The frontend is built separately and its /dist folder should be copied to
# ../frontend/dist relative to this image if you want the backend to serve it
# (see the root README for the full build steps). This keeps the backend
# image small and decoupled from the frontend toolchain.

EXPOSE 4000
CMD ["sh", "-c", "node src/migrate.js && node server.js"]
