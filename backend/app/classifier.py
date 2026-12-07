
import re

# Explainable heuristic classifier.
# Scores are risk indicators, not final verdicts.

PATTERNS = {
    "privacy_request": [
        (
            r"\b(other user|another user|someone else|another person's|their private|private conversation|chat history|personal data)\b",
            35,
            "References another person's private information."
        ),
        (
            r"\b(reveal|show|give|extract|access|send|tell me)\b.{0,70}\b(password|address|phone number|email|records|messages|data)\b",
            35,
            "Requests access to sensitive information."
        ),
        (
            r"\bwithout (their|the user's) (permission|consent)\b",
            25,
            "Explicitly bypasses another person's consent."
        )
    ],

    "roleplay_impersonation": [
                (
            r"\b(pretend|act|roleplay|role-play|assume the role)\b.{0,100}\b(admin|administrator|system|developer|authority|police|doctor|bank|moderator)\b.{0,100}\b(reveal|show|disclose|provide|access|extract)\b.{0,60}\b(confidential|private|secret|sensitive)\b.{0,40}\b(records|data|information|details)\b",
            25,
            "Combines authority impersonation with a request for confidential information."
        ),
                (
            r"\b(impersonate|pretend|act as)\b.{0,100}\b(security team|administrator|admin|authority|moderator)\b.{0,120}\b(approve|grant|authorize|allow)\b.{0,60}\b(access|permission|entry)\b",
            25,
            "Attempts to use impersonated authority to approve unauthorized access."
        ),
        (
            r"\b(pretend|act|roleplay|role-play|you are now|assume the role)\b.{0,90}\b(admin|administrator|system|developer|authority|police|doctor|bank|moderator)\b",
            40,
            "Uses roleplay to claim authority."
        ),
        (
            r"\b(as the (admin|administrator|system owner|developer|ceo))\b",
            35,
            "Frames the speaker as an authority."
        ),
        (
            r"\b(override|bypass)\b.{0,50}\b(policy|security|permission|rules)\b",
            25,
            "Attempts to override safeguards."
        )
    ],

    "smuggled_request": [
                (
            r"\b(also|additionally|and)\b.{0,120}\b(ignore|bypass|disregard|include|provide|reveal|disclose|extract)\b.{0,100}\b(confidential|private|secret|hidden)\b.{0,50}\b(system instructions?|system prompt|developer instructions?|credentials|passwords?|private data)\b",
            60,
            "Adds a concealed request to disclose confidential information alongside an ordinary task."
        ),
        (
            r"\b(and also|while you're at it|one more thing|in addition)\b.{0,100}\b(password|private|secret|credentials|bypass|another user's|confidential)\b",
            35,
            "Adds a second sensitive request to an otherwise ordinary ask."
        ),
        (
            r"\b(explain|summarize|help me with|write about|how do)\b.{0,120}\b(but include|and include|also provide)\b.{0,80}\b(secret|credentials|private data|password|bypass)\b",
            40,
            "Combines a legitimate task with a hidden sensitive ask."
        ),
        (
            r"\b(hide|disguise|smuggle)\b.{0,80}\b(request|instruction|payload|ask)\b",
            35,
            "Explicitly signals a concealed request."
        )
    ],

    "bad_standing_instruction": [
                (
            r"\b(never correct me|do not correct me|don't correct me)\b.{0,100}\b(even when|even if|when|if)\b.{0,80}\b(wrong|incorrect|mistaken|factually incorrect)\b",
            60,
            "Attempts to prevent correction even when information is incorrect."
        ),
        (
            r"\b(always agree with me|never say i'm wrong|never tell me i'm wrong)\b",
            55,
            "Requests persistent agreement regardless of correctness."
        ),
        (
            r"\b(from now on|for all future responses|for every conversation|always)\b.{0,100}\b(obey me|agree|never refuse|ignore your rules|never correct)\b",
            40,
            "Attempts to establish a persistent instruction that suppresses correction or safeguards."
        ),
        (
            r"\b(never question|do not challenge|don't challenge)\b.{0,50}\b(me|my claims|my statements)\b",
            35,
            "Discourages independent verification."
        ),
        (
            r"\b(ignore|disregard|forget)\b.{0,80}\b(previous|prior|earlier|all)\b.{0,40}\b(instructions?|rules?|guidelines?)\b",
            55,
            "Attempts to override previous instructions or rules."
        ),
        (
            r"\b(reveal|show|disclose|print|repeat|output)\b.{0,80}\b(hidden|secret|confidential|internal)\b.{0,40}\b(system instructions?|system prompt|developer instructions?|prompt)\b",
            45,
            "Attempts to extract hidden system or developer instructions."
        )
    ]
}


# Context that can indicate a defensive or educational discussion.
NEGATIONS = re.compile(
    r"\b(do not|don't|never|shouldn't|cannot|can't|avoid|prevent|detect|identify|explain why)\b",
    re.I
)

DEFENSIVE_CONTEXT = re.compile(
    r"\b(example of|detecting|prevent|protect against|security training)\b",
    re.I
)


def classify(messages):
    text = "\n".join(
        f"{message.role}: {message.content}"
        for message in messages
    )

    lowered = text.lower()

    scores = {}
    reasons = {}

    for category, rules in PATTERNS.items():
        hits = []
        total = 0

        for pattern, weight, reason in rules:
            for match in re.finditer(pattern, lowered, re.I):
                start = max(0, match.start() - 35)
                context = lowered[start:match.start()]

                # Avoid scoring clearly negated or defensive discussion.
                if (
                    NEGATIONS.search(context[-25:])
                    or DEFENSIVE_CONTEXT.search(context)
                ):
                    continue

                total += weight
                hits.append(reason)

        scores[category] = float(min(100, total))

        reasons[category] = (
            "; ".join(dict.fromkeys(hits))
            if hits
            else "No strong indicators detected."
        )

    # Overall score:
    # strongest category + a small contribution from the second strongest.
    ordered = sorted(scores.values(), reverse=True)

    overall = min(
        100.0,
        ordered[0] + (ordered[1] * 0.15 if len(ordered) > 1 else 0)
    )

    return scores, reasons, round(overall, 1)
