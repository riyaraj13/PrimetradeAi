# Scalability Note

## Current Architecture

```
Client (React) → Express API → MongoDB
```

Stateless JWT authentication means any API instance can handle any request — no session affinity needed.

---

## Horizontal Scaling Path

### Load Balancing
Drop Nginx or AWS ALB in front of multiple Express instances. Because tokens are self-contained JWTs verified with a shared secret, all instances can authenticate requests independently.

```
                    ┌── Express Instance 1
Client → Load Balancer ─┤── Express Instance 2
                    └── Express Instance 3
                              ↓
                         MongoDB Atlas
                       (replica set)
```

### Caching with Redis
The `/tasks` list endpoint is a prime cache candidate. A simple pattern:

```js
// On GET /tasks
const cached = await redis.get(`tasks:${userId}:${queryHash}`);
if (cached) return JSON.parse(cached);
const tasks = await Task.find(...);
await redis.setex(key, 300, JSON.stringify(tasks)); // 5 min TTL
return tasks;

// On POST/PUT/DELETE /tasks — invalidate
await redis.del(`tasks:${userId}:*`);
```

Cache hit rate for list endpoints typically reaches 70–80% in production, dramatically reducing DB load.

### Database Scaling
- **Read replicas**: Route `GET` queries to a secondary MongoDB replica
- **Indexes already in place**: `{ owner, status }`, `{ owner, createdAt }` cover the most common query patterns
- **Connection pooling**: `maxPoolSize: 10` per instance — tune based on MongoDB Atlas tier

---

## Microservices Migration Path

When a single Express monolith becomes a bottleneck, split by domain:

```
auth-service     → handles User model, JWT issuance
tasks-service    → handles Task CRUD
notification-svc → email/webhook dispatch
admin-service    → analytics + user management
```

Each service communicates via REST or message queue (RabbitMQ / SQS). An API Gateway (Kong, AWS API Gateway) handles routing and centralized rate limiting.

---

## Docker Deployment

```dockerfile
# Dockerfile (backend)
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY src ./src
EXPOSE 5000
CMD ["node", "src/app.js"]
```

```yaml
# docker-compose.yml
services:
  api:
    build: ./backend
    environment:
      - MONGODB_URI=mongodb://mongo:27017/primetrade
      - JWT_SECRET=${JWT_SECRET}
    depends_on: [mongo]
    ports: ["5000:5000"]
  mongo:
    image: mongo:7
    volumes: [mongo_data:/data/db]
volumes:
  mongo_data:
```

---

## What Would Change at 10k req/s

1. **Rate limiting moves to Redis** (current in-memory limiter doesn't work across instances)
2. **JWT blocklist** (for logout invalidation) stored in Redis with TTL
3. **Database read replicas** for all GET endpoints
4. **Pagination cursor-based** instead of skip/limit (skip is O(n) in MongoDB)
5. **CDN** for static frontend assets
6. **Structured logging** (Winston → CloudWatch/Datadog) replacing morgan
