# xAPI Educator Dashboard
> Cross-platform analytical dashboard for teachers · xAPI + AI/RAG + ML  
> **100% free stack** · Vercel + Railway + Groq + ChromaDB + TRAX LRS

---

## 🏗️ Architecture

```
Moodle / Canvas / SCORM / Blackboard / Google Classroom
        ↓ xAPI statements (ADL JSON)
   TRAX LRS (Railway — free)
        ↓ REST API /xapi/statements
   FastAPI Backend (Railway — free)
   ├── Analytics (KPIs, charts, verb distribution)
   ├── At-Risk Detection (rule-based + scikit-learn)
   └── RAG Agent (Groq Llama 3.3 70B + ChromaDB)
        ↓ REST API /api/*
   React Dashboard (Vercel — free)
```

---

## 🗂️ Project Structure

```
xapi-dashboard/
├── docker-compose.yml          ← Local development
├── .gitignore
├── README.md
│
├── frontend/                   ← React (deploy: Vercel)
│   ├── public/index.html
│   ├── package.json
│   ├── vercel.json
│   └── src/
│       ├── index.js
│       ├── App.jsx             ← Layout + navigation
│       ├── api/client.js       ← All API calls
│       └── views/
│           ├── Overview.jsx    ← KPIs + charts
│           ├── Students.jsx    ← Student table
│           ├── Alerts.jsx      ← At-risk detection
│           ├── AIAssistant.jsx ← RAG chat + reports
│           └── Statements.jsx  ← xAPI explorer
│
└── backend/                    ← FastAPI (deploy: Railway)
    ├── main.py                 ← All API routes
    ├── lrs_client.py           ← TRAX LRS connection
    ├── analytics.py            ← xAPI metric computation
    ├── at_risk.py              ← Risk detection (ML rules)
    ├── rag/
    │   ├── __init__.py
    │   └── agent.py            ← RAG Agent (Groq + ChromaDB)
    ├── adapters/
    │   ├── __init__.py
    │   ├── blackboard_adapter.py       ← Blackboard webhook
    │   └── google_classroom_adapter.py ← GC Pub/Sub
    ├── requirements.txt
    ├── Dockerfile
    └── .env.example
```

---

## ⚡ 4-Step Deployment (all free)

### Step 1 — Get a free Groq API key
1. Go to https://console.groq.com
2. Create a free account
3. Generate an API key → copy `gsk_xxxxx`

### Step 2 — Deploy Backend on Railway
1. Go to https://railway.app → New Project
2. **Deploy from GitHub** → connect this repo
3. Select the `backend/` folder
4. Add environment variables:
   ```
   GROQ_API_KEY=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
   GROQ_MODEL=llama-3.3-70b-versatile
   LRS_URL=http://trax-lrs.railway.internal:8080/xapi
   LRS_USER=admin
   LRS_PASS=changeme
   CHROMA_HOST=chromadb.railway.internal
   CHROMA_PORT=8000
   ```
5. Note the generated URL → e.g. `https://xapi-dashboard-api.up.railway.app`

### Step 3 — Deploy TRAX LRS on Railway
1. New Service in the same Railway project
2. Deploy from Docker Image → `ghcr.io/trax-project/trax-lrs:latest`
3. Add MySQL as an additional service (Railway suggests it automatically)

### Step 4 — Deploy Frontend on Vercel
1. Go to https://vercel.com → New Project
2. Connect the GitHub repo, select `frontend/`
3. Add environment variable:
   ```
   REACT_APP_API_URL=https://xapi-dashboard-api.up.railway.app
   ```
4. Deploy → your dashboard is live!

---

## 🖥️ Local Development

```bash
# Clone the repo
git clone <your-repo-url>
cd xapi-dashboard

# Start all services (LRS + ChromaDB + Backend)
GROQ_API_KEY=gsk_xxx docker compose up -d

# Start the frontend
cd frontend
npm install
npm start
# → http://localhost:3000
```

---

## 🔌 Connect Moodle to the LRS

1. In Moodle: Administration → Plugins → Install plugin
2. Install **Logstore xAPI** from https://moodle.org/plugins/logstore_xapi
3. Configure:
   - LRS URL: `https://your-lrs.up.railway.app/xapi/statements`
   - Username / Password: from your Railway env variables

Every student action now automatically generates an xAPI statement!

---

## 🔌 Connect Blackboard

1. Go to Blackboard Admin → System Admin → REST API Integrations
2. Create a new integration
3. Set Webhook URL: `https://your-backend.railway.app/adapters/blackboard/webhook`
4. Supported events: grade, login, submission, enrollment, file access (8 event types)

---

## 🔌 Connect Google Classroom

1. Enable Google Classroom API + Cloud Pub/Sub in your GCP project
2. Create a Service Account with Classroom readonly scope
3. Create a Pub/Sub push subscription pointing to:
   `https://your-backend.railway.app/adapters/gclassroom/pubsub`
4. Add `GOOGLE_CLOUD_PROJECT_ID` to your Railway environment

---

## 🤖 AI Features

| Feature | Technology | Cost |
|---|---|---|
| Q&A on student data | Groq Llama 3.3 70B | Free |
| RAG over xAPI statements | ChromaDB + embeddings | Free |
| Auto reports (weekly/monthly) | Groq LLM | Free |
| Personalized recommendations | Groq LLM + xAPI history | Free |
| At-risk detection | Rule-based ML (Python) | Free |

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/kpis` | Global KPIs |
| GET | `/api/students` | Student list with risk scores |
| GET | `/api/activity` | Daily activity (last N days) |
| GET | `/api/verbs` | xAPI verb distribution |
| GET | `/api/alerts` | At-risk students |
| GET | `/api/statements/recent` | Latest raw xAPI statements |
| POST | `/api/ai/ask` | RAG Q&A |
| POST | `/api/ai/report` | Auto-generate report |
| GET | `/api/ai/recommendations/{email}` | Student recommendations |
| POST | `/adapters/blackboard/webhook` | Blackboard events |
| POST | `/adapters/gclassroom/pubsub` | Google Classroom events |
| GET | `/health` | Health check |
| GET | `/docs` | Swagger UI |

---

## 💰 Total Cost: $0

| Service | Plan | Cost |
|---|---|---|
| Vercel | Hobby (free) | $0 |
| Railway | Starter ($5 credit given) | ~$0–3/mo |
| Groq API | Free (10k req/day) | $0 |
| TRAX LRS | Open-source MIT | $0 |
| ChromaDB | Open-source, on Railway | $0 |

---

## 🔮 Roadmap

```
v1.0 (current)  → Dashboard + basic xAPI metrics
v1.1            → Engagement heatmap + completion funnel
v1.2            → Full RAG agent with persistent memory
v2.0            → Random Forest at-risk (scikit-learn)
v2.1            → Multi-modal content recommendations
v3.0            → Auto PDF reports + email alerts
```
