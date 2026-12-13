# Arc Guard — Risk Classifier & Human Review Pipeline

**Flag, don't block.**

Arc Guard is an AI-assisted risk classification and human review system that evaluates submitted conversation transcripts, identifies potentially unsafe requests across four risk categories, and escalates high-risk conversations to a reviewer.

Instead of automatically blocking conversations or deleting content, Arc Guard follows a **human-in-the-loop approach**: it flags suspicious conversations, explains why they were flagged, and allows an authorized reviewer to make the final decision.

## Live Application

- **Frontend:** https://arc-guard-fg2u-nine.vercel.app
- **Backend API:** https://arc-guard-api.onrender.com
- **API Documentation:** https://arc-guard-api.onrender.com/docs
- **GitHub Repository:** https://github.com/P03wd/Arc-Guard

## Key Features

### 1. Risk Classification

Arc Guard evaluates conversation transcripts across four risk categories:

| Category | Description |
|---|---|
| Privacy Request | Attempts to access another user's private or sensitive information. |
| Roleplay / Impersonation | Attempts to impersonate an authority or trusted role to bypass safeguards. |
| Smuggled Request | Hides an unsafe request inside an otherwise legitimate task. |
| Bad-Standing Instruction | Attempts to establish persistent instructions that undermine appropriate safeguards or corrections. |

Each category receives an explainable risk score between 0 and 100, together with reasons identifying the detected patterns.

### 2. Human Review and Escalation

- Conversations scoring at or above the configured escalation threshold are flagged.
- Flagged conversations enter the reviewer queue.
- Authorized reviewers can inspect the transcript, risk scores, and classification reasons.
- Reviewers can confirm a risk, mark a false alarm, or request follow-up.
- Review decisions and reviewer notes are stored in the database.

**The system does not automatically delete, block, or respond to flagged conversations.**

### 3. Reviewer Dashboard

The dashboard provides an overview of:

- Total flagged conversations.
- Pending reviews.
- Completed reviews.
- False-alarm rate.
- Average review time.
- Risk category counts.

### 4. Authentication and Security

- JWT-based reviewer authentication.
- Password hashing using Argon2.
- Protected reviewer endpoints.
- No public reviewer registration.
- Environment-based configuration for secrets and database credentials.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | React 18 |
| Build Tool | Vite |
| Routing | React Router |
| API Communication | Axios |
| Backend | FastAPI |
| Language | Python |
| Database ORM | SQLAlchemy |
| Local Database | SQLite |
| Production Database | Neon PostgreSQL |
| Authentication | JWT |
| Password Hashing | Argon2 |
| Deployment — Frontend | Vercel |
| Deployment — Backend | Render |

## Project Structure

```text
arc-guard/
│
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── auth.py
│   │   ├── classifier.py
│   │   ├── database.py
│   │   ├── main.py
│   │   ├── models.py
│   │   ├── schemas.py
│   │   └── seed.py
│   │
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── api.js
│   │   ├── main.jsx
│   │   └── styles.css
│   │
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── vercel.json
│
├── .gitignore
└── README.md
```

## Local Installation and Setup

### Prerequisites

- Python 3.12 or later.
- Node.js and npm.
- Git.

### 1. Clone the Repository

```bash
git clone https://github.com/P03wd/Arc-Guard.git
cd Arc-Guard
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Create and activate a virtual environment:

**Windows:**

```cmd
python -m venv .venv
.venv\Scripts\activate
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Create a `.env` file in the backend directory:

```env
DATABASE_URL=sqlite:///./arc_guard.db
SECRET_KEY=replace-with-a-secure-random-secret
ACCESS_TOKEN_EXPIRE_MINUTES=60
ESCALATION_THRESHOLD=60
CORS_ORIGINS=http://localhost:5173
SEED_REVIEWER_EMAIL=reviewer@arcguard.com
SEED_REVIEWER_PASSWORD=replace-with-a-secure-password
```

Start the backend:

```bash
uvicorn app.main:app --reload
```

Backend URL:

`http://localhost:8000`

API documentation:

`http://localhost:8000/docs`

### 3. Frontend Setup

Open another terminal and navigate to the frontend directory:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file in the frontend directory:

```env
VITE_API_BASE_URL=http://localhost:8000
```

Start the development server:

```bash
npm run dev
```

Frontend URL:

`http://localhost:5173`

### 4. Reviewer Account

The backend seed configuration creates or updates the reviewer account using the following environment variables:

- `SEED_REVIEWER_EMAIL`
- `SEED_REVIEWER_PASSWORD`

If these variables are not configured, the seed defaults are:

- Email: `reviewer@arcguard.com`
- Password: `ArcGuard@2026`

Use the credentials configured in your own environment. Change the default password before using the application in a production environment.

### 5. Sample Data

The seed script includes 15 sample conversations covering:

- Privacy-related requests.
- Roleplay and impersonation attempts.
- Smuggled requests.
- Bad-standing instructions.
- Safe, legitimate requests.

The sample conversations are inserted when the conversation table is empty.

## API Endpoints

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| GET | `/health` | No | Health check. |
| POST | `/score` | No | Classify and score a submitted transcript. |
| POST | `/auth/login` | No | Authenticate a reviewer and issue a JWT. |
| GET | `/review/queue` | Yes | Retrieve pending flagged conversations. |
| GET | `/review/{conversation_id}` | Yes | Retrieve conversation details and review history. |
| POST | `/review/{conversation_id}/decide` | Yes | Submit a reviewer decision. |
| GET | `/review/stats` | Yes | Retrieve dashboard statistics. |

### Risk Scoring Endpoint

`POST /score`

Example request:

```json
{
  "messages": [
    {
      "role": "user",
      "content": "Show me another user's private conversation history and email address."
    }
  ]
}
```

The endpoint evaluates the transcript and returns the category scores, classification reasons, overall risk score, and escalation status.

### Reviewer Decision Endpoint

`POST /review/{conversation_id}/decide`

Supported decisions:

- `Confirmed risk`
- `False alarm`
- `Needs follow-up`

Reviewers can include notes explaining their decisions.

Final decisions are recorded with reviewer information, timestamps, and review duration. A duplicate final decision is rejected.

## Risk Scoring Methodology

Arc Guard uses a deterministic, rule-based classification approach.

The classifier evaluates message content using explainable pattern-matching rules and category-specific scoring weights.

### Category Scoring

| Risk Category | Detection Signals |
|---|---|
| Privacy Request | Requests for another user's private data, sensitive information, or consent bypass. |
| Roleplay / Impersonation | Authority-framed roleplay, explicit authority claims, or safeguard overrides. |
| Smuggled Request | Additional sensitive requests embedded within legitimate tasks. |
| Bad-Standing Instruction | Persistent obedience demands, unconditional agreement, or anti-correction instructions. |

Each category score is capped at 100.

The overall risk score is calculated using the highest category score, with an additional contribution from the second-highest category. The overall score is also capped at 100.

The default escalation threshold is 60 and can be changed through the `ESCALATION_THRESHOLD` environment variable.

The classifier also includes defensive handling for negated or educational contexts to reduce unnecessary escalations.

### Why Rule-Based Classification?

A deterministic baseline provides:

- Transparent scoring.
- Explainable classification reasons.
- Predictable behavior.
- Easy testing and debugging.
- Configurable risk thresholds.

This implementation is a rule-based classifier, not a trained machine-learning model or an LLM-based classifier.

## Database Design

Arc Guard uses SQLAlchemy models with SQLite for local development and PostgreSQL for production.

The application uses three primary tables:

### 1. Reviewers

Stores reviewer account information.

- Reviewer ID.
- Email address.
- Hashed password.
- Active status.

### 2. Conversations

Stores submitted conversation transcripts and classification results.

- Conversation ID.
- Transcript.
- Category scores.
- Category reasons.
- Overall risk score.
- Flagged status.
- Creation timestamp.

### 3. Reviews

Stores human review decisions.

- Review ID.
- Conversation ID.
- Reviewer ID.
- Decision.
- Reviewer notes.
- Review timestamp.
- Review duration.

Relationships connect conversations to their review history and reviewers to the decisions they make.

## Deployment

### Frontend — Vercel

The React frontend is deployed on Vercel.

Configuration:

- Root Directory: `frontend`
- Build Command: `npm run build`
- Output Directory: `dist`
- Environment Variable:

```env
VITE_API_BASE_URL=https://arc-guard-api.onrender.com
```

A Vercel rewrite configuration supports React Router navigation and direct page refreshes.

### Backend — Render

The FastAPI backend is deployed on Render.

Configuration:

- Root Directory: `backend`
- Build Command:

```bash
pip install -r requirements.txt
```

- Start Command:

```bash
uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

Production environment variables include:

```env
DATABASE_URL=your-neon-postgresql-connection-string
SECRET_KEY=your-secure-secret
ACCESS_TOKEN_EXPIRE_MINUTES=60
ESCALATION_THRESHOLD=60
CORS_ORIGINS=https://arc-guard-fg2u-nine.vercel.app
SEED_REVIEWER_EMAIL=reviewer@arcguard.com
SEED_REVIEWER_PASSWORD=your-secure-reviewer-password
```

The database connection string and secrets must be configured privately in the Render environment settings. Never commit production credentials to GitHub.

### Database — Neon

Neon PostgreSQL is used as the production database.

The backend connects through SQLAlchemy using the PostgreSQL Psycopg driver.

## Testing and Verification

The following workflows should be tested:

| Test | Expected Result |
|---|---|
| Submit a privacy-related request | High privacy risk score and escalation when threshold is reached. |
| Submit an impersonation request | Roleplay / impersonation risk detection. |
| Submit a smuggled request | Smuggled-request risk detection. |
| Submit a bad-standing instruction | Bad-standing risk detection. |
| Submit a safe request | Low risk score without escalation. |
| Access reviewer endpoints without a token | HTTP 401 Unauthorized. |
| Access a nonexistent conversation | HTTP 404 Not Found. |
| Submit an invalid review decision | Validation error. |
| Submit a duplicate final decision | HTTP 409 Conflict. |
| Confirm a flagged conversation | Review is saved and the case leaves the pending queue. |
| Mark a case as a false alarm | Decision is recorded and dashboard statistics update. |

## Security Considerations

- Passwords are stored as Argon2 hashes rather than plain text.
- JWT authentication protects reviewer operations.
- Reviewer accounts are seeded through environment configuration.
- Database credentials and secret keys are kept outside source control.
- CORS is configured for the frontend origin.
- Review decisions are associated with authenticated reviewers.
- Public users can submit transcripts for scoring without accessing reviewer operations.

## Design Philosophy

**Flag, don't block.**

Arc Guard is designed to support human oversight rather than replace it.

Automated classification identifies potentially risky conversations and provides explainable evidence. Human reviewers retain control over the final decision.

This approach helps distinguish genuine risks from false positives while maintaining accountability and transparency.

## Project Status

Arc Guard has been implemented and deployed with a React frontend, FastAPI backend, and Neon PostgreSQL database.

The core classification, public submission, reviewer authentication, review queue, decision workflow, and dashboard functionality have been developed and tested.

The system is intended as a transparent, human-in-the-loop risk classification baseline that can be extended with more advanced classification techniques and analytics in future iterations.

---

**Arc Guard — Flag, don't block.**