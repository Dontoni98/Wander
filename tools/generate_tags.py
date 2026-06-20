#!/usr/bin/env python3
"""
WanderTag batch provisioning tool.

WORKFLOW
--------
1. Generate codes (public codes + activation codes + hashes, placeholders for NFC UIDs):

       uv run generate_tags.py generate 100 --output tags.csv

2. Open tags.csv and fill in the `nfc_uid` column from your manufacturer's
   chip list (and `fdxb_chip_number` if applicable).

3. Push to Supabase (inserts nfc_tags + activation_codes):

       uv run generate_tags.py push tags.csv

   Requires env vars (or a tools/.env file):
       SUPABASE_URL=https://xxxx.supabase.co
       SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

NOTES
-----
- Both public_code and activation_code use unambiguous chars (no 0/O/1/I/L).
- public_code: 8 random chars (e.g. A3K9XQ72) — non-enumerable URL slug.
- activation_code: XXXX-XXXX (e.g. A3KX-Q72M) — short enough to type from packaging.
- activation_code is NEVER stored in Supabase — print it on packaging only.
- code_hash is SHA-256 of the stripped code (no dash) — matches the claim-tag Edge Function.
"""
import argparse
import csv
import hashlib
import json
import os
import secrets
import sys
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path


# ---------------------------------------------------------------------------
# Core crypto helpers
# ---------------------------------------------------------------------------

# 31 unambiguous chars — no 0/O/1/I/L to prevent read/type mistakes
CHARSET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


def random_code(length: int) -> str:
    return "".join(secrets.choice(CHARSET) for _ in range(length))


def make_public_code() -> str:
    """8 random unambiguous chars — non-enumerable URL slug (~850B combos)."""
    return random_code(8)


def make_activation_code() -> tuple[str, str]:
    """Return (raw_code, sha256_hex_hash).

    Format: XXXX-XXXX using unambiguous chars (no 0/O/1/I/L).
    Dash is cosmetic — hash is computed on the stripped code to match the
    claim-tag Edge Function, which also strips dashes before hashing.
    """
    raw = f"{random_code(4)}-{random_code(4)}"
    code_hash = hashlib.sha256(raw.replace("-", "").encode("ascii")).hexdigest()
    return raw, code_hash


# ---------------------------------------------------------------------------
# .env loader (no third-party deps)
# ---------------------------------------------------------------------------

def load_dotenv(path: Path) -> None:
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        os.environ.setdefault(key, value)


# ---------------------------------------------------------------------------
# Supabase REST helpers
# ---------------------------------------------------------------------------

def supabase_post(url: str, key: str, payload: list[dict]) -> list[dict]:
    """POST a JSON array to a PostgREST endpoint; return inserted rows."""
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "apikey": key,
            "Authorization": f"Bearer {key}",
            "Content-Type": "application/json",
            "Prefer": "return=representation",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        raise SystemExit(f"Supabase error {exc.code}: {body}") from exc


# ---------------------------------------------------------------------------
# Subcommands
# ---------------------------------------------------------------------------

def cmd_generate(args: argparse.Namespace) -> None:
    expires_at = (
        datetime.now(timezone.utc) + timedelta(days=args.expires_days)
    ).strftime("%Y-%m-%dT%H:%M:%SZ")

    fieldnames = ["public_code", "nfc_uid", "fdxb_chip_number",
                  "activation_code", "code_hash", "expires_at"]

    if args.output == "-":
        out = sys.stdout
        should_close = False
    else:
        out = open(args.output, "w", newline="", encoding="utf-8")
        should_close = True

    try:
        writer = csv.DictWriter(out, fieldnames=fieldnames)
        writer.writeheader()
        for _ in range(args.count):
            code, code_hash = make_activation_code()
            writer.writerow({
                "public_code": make_public_code(),
                "nfc_uid": "",          # fill in from manufacturer data
                "fdxb_chip_number": "", # optional
                "activation_code": code,
                "code_hash": code_hash,
                "expires_at": expires_at,
            })
    finally:
        if should_close:
            out.close()

    if should_close:
        print(
            f"Generated {args.count} tag(s) → {args.output}\n"
            f"Fill in the nfc_uid column, then run: uv run generate_tags.py push {args.output}",
            file=sys.stderr,
        )


def cmd_push(args: argparse.Namespace) -> None:
    # Load credentials
    load_dotenv(Path(__file__).parent / ".env")
    supabase_url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    service_key  = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not supabase_url or not service_key:
        raise SystemExit(
            "Missing credentials.\n"
            "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY as env vars\n"
            "or create tools/.env with those two lines."
        )

    # Read CSV
    path = Path(args.csv_file)
    if not path.exists():
        raise SystemExit(f"File not found: {path}")

    rows = list(csv.DictReader(path.open(encoding="utf-8")))
    if not rows:
        raise SystemExit("CSV is empty.")

    # Validate required columns
    required = {"public_code", "nfc_uid", "activation_code", "code_hash", "expires_at"}
    missing = required - set(rows[0].keys())
    if missing:
        raise SystemExit(f"CSV is missing columns: {', '.join(missing)}")

    # Warn about missing nfc_uid
    blank_uid = [r["public_code"] for r in rows if not r["nfc_uid"].strip()]
    if blank_uid and not args.allow_null_uid:
        raise SystemExit(
            f"{len(blank_uid)} row(s) have an empty nfc_uid "
            f"(e.g. {blank_uid[0]}).\n"
            "Fill them in first, or pass --allow-null-uid to insert anyway."
        )

    print(f"Pushing {len(rows)} tag(s) to {supabase_url} …")

    success = 0
    errors  = 0

    for row in rows:
        public_code     = row["public_code"].strip().upper()
        nfc_uid         = row["nfc_uid"].strip() or None
        fdxb            = row.get("fdxb_chip_number", "").strip() or None
        code_hash       = row["code_hash"].strip()
        expires_at      = row["expires_at"].strip()

        # 1. Insert nfc_tag
        try:
            inserted = supabase_post(
                f"{supabase_url}/rest/v1/nfc_tags",
                service_key,
                [{"public_code": public_code, "nfc_uid": nfc_uid,
                  "fdxb_chip_number": fdxb, "status": "ACTIVE"}],
            )
            tag_id = inserted[0]["tag_id"]
        except SystemExit as exc:
            print(f"  SKIP {public_code}: {exc}", file=sys.stderr)
            errors += 1
            continue

        # 2. Insert activation_code
        try:
            supabase_post(
                f"{supabase_url}/rest/v1/activation_codes",
                service_key,
                [{"tag_id": tag_id, "code_hash": code_hash,
                  "expires_at": expires_at, "is_active": True}],
            )
        except SystemExit as exc:
            print(f"  WARN {public_code}: tag inserted but activation_code failed: {exc}",
                  file=sys.stderr)
            errors += 1
            continue

        print(f"  OK  {public_code}  tag_id={tag_id}")
        success += 1

    print(f"\nDone: {success} pushed, {errors} failed.")


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(
        description="WanderTag batch provisioning tool",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog=__doc__,
    )
    sub = parser.add_subparsers(dest="command", required=True)

    # generate subcommand
    gen = sub.add_parser("generate", help="Generate tag codes and output CSV")
    gen.add_argument("count", type=int, nargs="?", default=1,
                     help="Number of tags (default: 1)")
    gen.add_argument("--expires-days", type=int, default=365,
                     help="Days until activation code expires (default: 365)")
    gen.add_argument("--output", default="-",
                     help="Output CSV path; - for stdout (default: -)")

    # push subcommand
    push = sub.add_parser("push", help="Push a completed CSV to Supabase")
    push.add_argument("csv_file", help="Path to the CSV produced by 'generate'")
    push.add_argument("--allow-null-uid", action="store_true",
                      help="Allow rows with empty nfc_uid (will insert NULL)")

    args = parser.parse_args()

    if args.command == "generate":
        cmd_generate(args)
    elif args.command == "push":
        cmd_push(args)


if __name__ == "__main__":
    main()
