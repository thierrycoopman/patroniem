# /// script
# requires-python = ">=3.11"
# dependencies = ["jsonschema>=4.22,<5", "ruamel.yaml>=0.18,<0.20"]
# ///
"""Check the versioned configuration contracts using fictional data."""

import json
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker
from ruamel.yaml import YAML

ROOT = Path(__file__).resolve().parents[1]
EXAMPLES = ROOT / "examples/site"
RESERVED = {"__proto__", "constructor", "prototype"}
PERSON_TYPES = {"person", "family", "tree", "timeline", "kinship"}


def plain_data(value):
    if isinstance(value, dict):
        for key, child in value.items():
            if not isinstance(key, str) or key in RESERVED:
                raise ValueError(f"Invalid key {key}")
            plain_data(child)
    elif isinstance(value, list):
        for child in value:
            plain_data(child)
    return value


def load_yaml(raw):
    return plain_data(YAML(typ="safe").load(raw))


def schema_validator(name):
    schema = json.loads((ROOT / f"schemas/{name}.v1.schema.json").read_text())
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema, format_checker=FormatChecker())


def check_document(name):
    validator = schema_validator(name)
    document = load_yaml((EXAMPLES / f"{name}.yaml").read_text(encoding="utf-8-sig"))
    validator.validate(document)
    return document, validator


def ids(rows):
    keys = {row["id"] for row in rows}
    if len(keys) != len(rows):
        raise ValueError("Duplicate reference ID")
    return keys


def require(ref, targets):
    if ref not in targets:
        raise ValueError(f"Unknown reference {ref}")


def check_references(site, *, people, sources, stories):
    collections = ids(site["collections"])
    pages = ids(site["pages"])
    branches = ids(site.get("branches", []))
    targets = {kind: people for kind in PERSON_TYPES} | {
        "source": sources, "story": stories, "collection": collections, "branch": branches, "page": pages,
    }
    for link in site["navigation"]:
        if link.startswith("page:"):
            require(link[5:], pages)
    for block in site["home"]:
        if block["type"] == "collection":
            require(block["collection"], collections)
    for branch in site.get("branches", []):
        if "root" in branch:
            require(branch["root"], people)
    for page in [*site["pages"], {"blocks": site.get("highlights", [])}]:
        for block in page["blocks"]:
            if block["type"] in targets:
                require(block["ref"], targets[block["type"]])
    links = {
        page["id"]: [block["ref"] for block in page["blocks"] if block["type"] == "page"]
        for page in site["pages"]
    }
    checked = set()

    def visit(page, stack):
        if page in stack:
            raise ValueError(f"Circular page reference at {page}")
        if page in checked:
            return
        for child in links[page]:
            visit(child, stack | {page})
        checked.add(page)

    for page in links:
        visit(page, set())


def check_rules(profile):
    for index, rule in enumerate(profile["rules"]):
        for other in profile["rules"][:index]:
            if rule["path"] == other["path"] and (
                "when" not in other or "when" not in rule or other["when"] == rule["when"]
            ):
                raise ValueError(f"Overlapping import rules at {rule['path']}")


def frontmatter(raw):
    lines = raw.removeprefix("\ufeff").splitlines()
    if not lines or lines[0] != "---":
        raise ValueError("Missing article header")
    try:
        end = lines.index("---", 1)
    except ValueError as error:
        raise ValueError("Unclosed article header") from error
    return load_yaml("\n".join(lines[1:end]))


def reject(validator, document, changes):
    for change in changes:
        if validator.is_valid(document | change):
            raise ValueError(f"Unexpectedly accepted {change}")


site, site_validator = check_document("site")
article_path = EXAMPLES / "article.md"
people, sources, stories = {"marie"}, {"gezin"}, {article_path.stem}
check_references(site, people=people, sources=sources, stories=stories)
reject(site_validator, site, [
    {"showLiving": True},
    {"theme": "javascript"},
    {"navigation": ["home", "home"]},
    {"home": []},
    {"home": [{"type": "search", "heading": "Zoeken"}] * 2},
    {"home": [site["home"][0], site["home"][1], site["home"][1]]},
    {"charts": site["charts"] | {"initialGenerations": 9}},
    {"charts": site["charts"] | {"showPortraits": "false"}},
    {"highlights": [{"type": "text", "ref": "  "}]},
])
profile, profile_validator = check_document("import")
check_rules(profile)
reject(profile_validator, profile, [
    {"autoMerge": True},
    {"dialect": 7.0},
    {"dialect": "7.0", "encoding": "ANSEL"},
    {"rules": [{"path": "FAM._EVENT", "suggest": "publish"}]},
    {"rules": [{"path": "FAM._EVENT", "suggest": "occupation"}]},
])
article_validator = schema_validator("article")
article = frontmatter(article_path.read_text(encoding="utf-8-sig"))
article_validator.validate(article)
for key, targets in (("people", people), ("branches", ids(site.get("branches", []))), ("relatedSources", sources)):
    for ref in article.get(key, []):
        require(ref, targets)
for entry in article.get("placements", []):
    require(entry["ref"], sources if entry["type"] == "source" else stories)
    if "detail" in entry:
        require(entry["detail"], sources)
reject(article_validator, article, [{"placements": [{"after": -1, "type":"source", "ref":"album"}]}])
reject(article_validator, article, [{"approved": True}, {"branches": ["west", "west"]}, {"date": "2023-02-29"}])
print("Checked the site, import and article examples, references, and invalid variants.")
