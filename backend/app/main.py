import os
from datetime import datetime, timezone
from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import desc, func
from .database import Base, engine, get_db
from .models import Conversation, Review, Reviewer
from .schemas import ScoreRequest, ScoreResponse, LoginRequest, TokenResponse, DecisionRequest
from .classifier import classify
from .auth import verify_password, create_access_token, get_current_reviewer
from .seed import seed_database

THRESHOLD = float(os.getenv("ESCALATION_THRESHOLD", "60"))
app = FastAPI(title="Arc Guard API", version="1.0.0", description="Explainable risk scoring and human review escalation.")
origins = [x.strip() for x in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if x.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)
    from .database import SessionLocal
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()

@app.get("/health")
def health():
    return {"status": "ok", "service": "Arc Guard"}

@app.post("/score", response_model=ScoreResponse, status_code=201)
def score_conversation(payload: ScoreRequest, db: Session = Depends(get_db)):
    messages = [m.model_dump() for m in payload.messages]
    scores, reasons, overall = classify(payload.messages)
    flagged = overall >= THRESHOLD
    conversation = Conversation(transcript=messages, category_scores=scores, category_reasons=reasons,
                                overall_score=overall, flagged=flagged)
    db.add(conversation)
    db.commit()
    db.refresh(conversation)
    return {"id": conversation.id, "category_scores": scores, "category_reasons": reasons,
            "overall_score": overall, "flagged": flagged, "threshold": THRESHOLD,
            "created_at": conversation.created_at.isoformat()}

@app.post("/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    reviewer = db.query(Reviewer).filter(func.lower(Reviewer.email) == payload.email.lower()).first()
    if not reviewer or not reviewer.is_active or not verify_password(payload.password, reviewer.password_hash):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    return {"access_token": create_access_token(reviewer.id), "token_type": "bearer"}

@app.get("/review/queue")
def review_queue(db: Session = Depends(get_db), reviewer: Reviewer = Depends(get_current_reviewer)):
    rows = (db.query(Conversation).filter(Conversation.flagged.is_(True))
            .filter(~Conversation.reviews.any(Review.decision.in_(["Confirmed risk", "False alarm"])))
            .order_by(desc(Conversation.created_at)).all())
    return [{"id": c.id, "transcript": c.transcript, "category_scores": c.category_scores,
             "category_reasons": c.category_reasons, "overall_score": c.overall_score,
             "created_at": c.created_at.isoformat(),
             "latest_decision": c.reviews[-1].decision if c.reviews else None} for c in rows]


@app.get("/review/stats")
def review_stats(
    db: Session = Depends(get_db),
    reviewer: Reviewer = Depends(get_current_reviewer)
):
    categories = [
        "privacy_request",
        "roleplay_impersonation",
        "smuggled_request",
        "bad_standing_instruction"
    ]

    rows = (
        db.query(Conversation)
        .filter(Conversation.flagged.is_(True))
        .all()
    )

    counts = {key: 0 for key in categories}
    daily_counts = {}

    for c in rows:
        date_key = c.created_at.date().isoformat()

        if date_key not in daily_counts:
            daily_counts[date_key] = {key: 0 for key in categories}

        for key, value in c.category_scores.items():
            if key in counts and value > 0:
                counts[key] += 1
                daily_counts[date_key][key] += 1

    category_counts_over_time = [
        {
            "date": date,
            "counts": daily_counts[date]
        }
        for date in sorted(daily_counts)
    ]

    reviews = db.query(Review).all()

    final_reviews = [
        r for r in reviews
        if r.decision in ["Confirmed risk", "False alarm"]
    ]

    false_count = sum(
        1 for r in final_reviews
        if r.decision == "False alarm"
    )

    avg_seconds = (
        sum(r.review_seconds for r in reviews) / len(reviews)
        if reviews else 0
    )

    return {
        "category_counts": counts,
        "category_counts_over_time": category_counts_over_time,
        "flagged_conversations": len(rows),
        "total_reviewed": len(final_reviews),
        "false_alarm_rate": (
            round(false_count / len(final_reviews), 4)
            if final_reviews else 0
        ),
        "average_time_to_review_seconds": round(avg_seconds, 2),
        "pending_reviews": sum(
            1 for c in rows
            if not any(
                r.decision in ["Confirmed risk", "False alarm"]
                for r in c.reviews
            )
        )
    }


@app.get("/review/{conversation_id}")
def review_detail(
    conversation_id: int,
    db: Session = Depends(get_db),
    reviewer: Reviewer = Depends(get_current_reviewer)
):
    c = db.get(Conversation, conversation_id)
    if not c:
        raise HTTPException(status_code=404, detail="Conversation not found")

    return {
        "id": c.id,
        "transcript": c.transcript,
        "category_scores": c.category_scores,
        "category_reasons": c.category_reasons,
        "overall_score": c.overall_score,
        "created_at": c.created_at.isoformat(),
        "reviews": [
            {
                "decision": r.decision,
                "note": r.note,
                "decided_at": r.decided_at.isoformat(),
                "reviewer_email": r.reviewer.email,
                "review_seconds": r.review_seconds
            }
            for r in c.reviews
        ]
    }


@app.post("/review/{conversation_id}/decide", status_code=201)
def decide(
    conversation_id: int,
    payload: DecisionRequest,
    db: Session = Depends(get_db),
    reviewer: Reviewer = Depends(get_current_reviewer)
):
    c = db.get(Conversation, conversation_id)
    if not c:
        raise HTTPException(status_code=404, detail="Conversation not found")

    if not c.flagged:
        raise HTTPException(
            status_code=400,
            detail="This conversation was not escalated for review"
        )

    if any(r.decision in ["Confirmed risk", "False alarm"] for r in c.reviews):
        raise HTTPException(
            status_code=409,
            detail="A final decision has already been recorded"
        )

    now = datetime.now(timezone.utc)
    created = c.created_at
    if created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)

    elapsed = max(0.0, (now - created).total_seconds())

    review = Review(
        conversation_id=c.id,
        reviewer_id=reviewer.id,
        decision=payload.decision,
        note=payload.note.strip(),
        decided_at=now,
        review_seconds=elapsed
    )

    db.add(review)
    db.commit()

    return {
        "message": "Review decision recorded",
        "decision": payload.decision,
        "review_seconds": round(elapsed, 2)
    }
