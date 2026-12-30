#!/usr/bin/env python3
import argparse
import json
import re
import sys
from html import escape, unescape
from pathlib import Path

from social_proof_content import sync_homepage
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parents[1]
FACTS_PATH = ROOT / "data" / "product-facts.json"
CONFIG_PATH = ROOT / "site-config.js"
REVIEWS_PATH = ROOT / "data" / "app-store-reviews.json"


def parse_args():
    parser = argparse.ArgumentParser(description="Sync crawler-visible product copy.")
    parser.add_argument("--check", action="store_true", help="Report drift without writing files.")
    return parser.parse_args()


def generated_block(text, name, declaration):
    pattern = re.compile(
        rf'(?P<start>  // generated:{re.escape(name)}:start\n).*?'
        rf'(?P<end>\n  // generated:{re.escape(name)}:end)',
        re.S,
    )
    match = pattern.search(text)
    if not match:
        raise RuntimeError(f"Missing generated block markers for {name}")
    return text[:match.start()] + match.group("start") + declaration + match.group("end") + text[match.end():]


def js_declaration(name, value):
    payload = json.dumps(value, ensure_ascii=False, indent=2)
    indented = "\n".join("  " + line for line in payload.splitlines())
    return f"  var {name} = {indented.lstrip()};"


def normalize_text(value):
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", value))).strip()


def replace_data_copy(text, attribute, values):
    pattern = re.compile(
        rf'(?P<open><(?P<tag>[a-z][a-z0-9]*)\b[^>]*\b{re.escape(attribute)}="(?P<key>[^"]+)"[^>]*>)'
        rf'(?P<body>.*?)</(?P=tag)>',
        re.S | re.I,
    )

    def repl(match):
        key = match.group("key")
        value = values
        for part in key.split("."):
            if not isinstance(value, dict) or part not in value:
                return match.group(0)
            value = value[part]
        if not isinstance(value, str):
            return match.group(0)

        opening = match.group("open")

        # Keep deliberate inline links when their visible wording already matches.
        if "<" in match.group("body") and normalize_text(match.group("body")) == value:
            body = match.group("body")
        else:
            body = escape(value)
        return opening + body + f'</{match.group("tag")}>'

    return pattern.sub(repl, text)


def desired_files():
    facts = json.loads(FACTS_PATH.read_text(encoding="utf-8"))
    product_claims = facts["product_claims"]

    desired = {}
    reviews = json.loads(REVIEWS_PATH.read_text(encoding="utf-8"))
    config = CONFIG_PATH.read_text(encoding="utf-8")
    config = generated_block(config, "product-claims", js_declaration("productClaims", product_claims))
    campaign = facts["app_store_campaign"]
    provider = campaign.get("provider_token")
    if provider is not None and not re.fullmatch(r"[0-9]+", str(provider)):
        raise ValueError("App Store provider token must come from an Apple campaign URL and contain digits only")
    config = generated_block(config, "app-store-campaign", js_declaration("appStoreCampaign", campaign))
    campaign_tokens = dict(re.findall(r'^\s*([A-Za-z][A-Za-z0-9]*): campaignUrl\("([^"]+)"\)', config, re.M))
    config, site_url_count = re.subn(
        r'(?P<prefix>\bsiteUrl:\s*)"[^"]*"',
        lambda match: match.group("prefix") + json.dumps(facts["site_url"].rstrip("/")),
        config,
        count=1,
    )
    if site_url_count != 1:
        raise RuntimeError("Expected one siteUrl in site-config.js")
    desired[CONFIG_PATH] = config

    for path in sorted(ROOT.rglob("*.html")):
        if ".git" in path.parts:
            continue
        html = path.read_text(encoding="utf-8")
        updated = replace_data_copy(html, "data-claim-copy", product_claims)
        relative = path.relative_to(ROOT)
        updated = sync_homepage(updated, relative, facts, reviews)
        def update_campaign(match):
            anchor = match.group(0)
            href = re.search(r'\bhref="([^"]+)"', anchor)
            if not href:
                return anchor
            url = urlsplit(unescape(href.group(1)))
            if url.scheme != "https" or url.hostname != "apps.apple.com":
                return anchor
            query = dict(parse_qsl(url.query))
            key = re.search(r'data-app-store-campaign="([^"]+)"', anchor)
            token = campaign_tokens.get(key.group(1)) if key else query.get("ct")
            if not token:
                token = campaign_tokens["siteDefault"]
            query["ct"] = token
            if provider:
                query.update(pt=str(provider), mt="8")
            else:
                query.pop("pt", None)
                query.pop("mt", None)
            value = urlunsplit(url._replace(query=urlencode(query)))
            return anchor[:href.start(1)] + escape(value, quote=True) + anchor[href.end(1):]
        updated = re.sub(r'<a\b(?=[^>]*\bdata-app-store-link\b)[^>]*>', update_campaign, updated)
        if updated != html:
            desired[path] = updated
    return desired


def main():
    args = parse_args()
    desired = desired_files()
    changed = [path for path, value in desired.items() if path.read_text(encoding="utf-8") != value]
    if args.check:
        if changed:
            print("content drift:")
            for path in changed:
                print(path.relative_to(ROOT))
            return 1
        print("content sync check passed")
        return 0

    for path in changed:
        path.write_text(desired[path], encoding="utf-8")
    print(f"synced {len(changed)} files")
    return 0


if __name__ == "__main__":
    sys.exit(main())
