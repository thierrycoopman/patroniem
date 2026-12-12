# /// script
# requires-python = ">=3.11"
# dependencies = ["jsonschema>=4.22,<5", "ruamel.yaml>=0.18,<0.20"]
# ///
"""Check the proposed configuration contracts using fictional data."""

import json
from pathlib import Path

from jsonschema import Draft202012Validator
from ruamel.yaml import YAML

ROOT = Path(__file__).resolve().parents[1]


def check_document(name):
    schema = json.loads((ROOT / f"schemas/{name}.v1.schema.json").read_text())
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema)
    document = YAML(typ="safe").load(ROOT / f"examples/site/{name}.yaml")
    validator.validate(document)
    return document, validator


def check_references(site):
    collections = {item["id"] for item in site["collections"]}
    pages = {item["id"] for item in site["pages"]}
    if len(collections) != len(site["collections"]) or len(pages) != len(site["pages"]):
        raise ValueError("Duplicate collection or page ID")
    for link in site["navigation"]:
        if link.startswith("page:") and link[5:] not in pages:
            raise ValueError(f"Unknown page {link}")
    for block in site["home"]:
        if block["type"] == "collection" and block["collection"] not in collections:
            raise ValueError("Unknown homepage collection")
    for page in site["pages"]:
        for block in page["blocks"]:
            if block["type"] == "collection" and block["ref"] not in collections:
                raise ValueError("Unknown page collection")


def reject(validator, document, changes):
    for change in changes:
        if validator.is_valid(document | change):
            raise ValueError(f"Unexpectedly accepted {change}")


site, site_validator = check_document("site")
check_references(site)
reject(site_validator, site, [
    {"showLiving": True},
    {"theme": "javascript"},
    {"navigation": ["home", "home"]},
    {"home": []},
    {"home": [{"type": "search", "heading": "Zoeken"}] * 2},
    {"charts": site["charts"] | {"initialGenerations": 9}},
    {"charts": site["charts"] | {"showPortraits": "false"}},
])
profile, profile_validator = check_document("import")
reject(profile_validator, profile, [
    {"autoMerge": True},
    {"dialect": 7.0},
    {"rules": [{"path": "FAM._EVENT", "suggest": "publish"}]},
])
print("Checked two schemas, two examples, internal references and ten invalid variants.")
article_schema = json.loads((ROOT / "schemas/article.v1.schema.json").read_text())
Draft202012Validator.check_schema(article_schema)
front = (ROOT / "examples/site/article.md").read_text().split("---\n")[1]
article = YAML(typ="safe").load(front)
article_validator = Draft202012Validator(article_schema)
article_validator.validate(article)
reject(article_validator, article, [{"approved": True}, {"branches": ["west", "west"]}])
print("Checked article metadata and rejection of publication overrides.")
