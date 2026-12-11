# Hook MkDocs pentru site-ul cursului (GitHub Pages). Acelasi fisier in toate cursurile IEEIA;
# repo-ul il ia din repo_url (mkdocs.yml).
# Lectiile raman scrise pentru GitHub si pentru Word (docs/*.md); aici doar le adaptam pentru site:
#   - pagina de start = README.md, cu legaturile rescrise;
#   - solutiile (solutii/**/*.md), daca exista, devin pagini ale site-ului;
#   - legaturile spre fisiere care nu sunt pe site (sql/, src/, tests/ ...) duc la fisierul de pe GitHub;
#   - casetele GitHub (> [!NOTE] + **Titlu**) devin casete MkDocs, cu aceleasi nume ca in Word;
#   - <details><summary>Răspunsuri</summary> devine o caseta pliabila;
#   - sub titlul fiecarei lectii NN-*.md apar butoanele etapei (cod, Word, diferente, solutii);
#   - primul element din meniu duce la portalul cu toate cursurile (https://<organizatie>.github.io/).
import posixpath
import re
from pathlib import Path

from mkdocs.structure.files import File
from mkdocs.structure.nav import Link, Section

ROOT = Path(__file__).resolve().parent.parent
SOLUTIONS = "solutii"

# tipul casetei dupa titlul ingrosat de pe primul rand (partea dinainte de ":")
TITLE_TYPES = {
    "Obiectivele capitolului": "abstract",
    "Obiectivele lucrării": "abstract",
    "Ce trebuie să știi dinainte": "info",
    "Înainte de a începe": "info",
    "Față de Oracle": "oracle",
    "Versiuni mai noi": "info",
    "Rezumat": "success",
    "Livrabil": "success",
    "Exercițiu": "example",
    "Experiment": "example",
    "Temă pe proiectul propriu": "example",
    "Verificați-vă înțelegerea": "question",
    "Întrebare": "question",
    "Sfat": "tip",
    "Bune practici": "tip",
    "Atenție": "warning",
    "Pentru administrator": "warning",
    "Observație": "note",
}
# tipul si titlul implicit dupa sintaxa GitHub
KIND_DEFAULTS = {
    "NOTE": ("note", "Observație"),
    "TIP": ("tip", "Bune practici"),
    "WARNING": ("warning", "Atenție"),
    "IMPORTANT": ("abstract", "Important"),
    "CAUTION": ("danger", "Pericol"),
}

FENCE = re.compile(r"^\s*(```+|~~~+)")
ALERT = re.compile(r"^> ?\[!(NOTE|TIP|WARNING|IMPORTANT|CAUTION)\]\s*$")
BOLD_TITLE = re.compile(r"^\*\*(.+?)\*\*:?\s*$")
LESSON = re.compile(r"^(\d\d)-.+\.md$")
LINK = re.compile(r"(\]\()([^)\s]+)(\))")


def repo_url(config):
    return config["repo_url"].rstrip("/")


# ---------------------------------------------------------------- fisierele site-ului

def on_files(files, config):
    files.append(File.generated(config, "index.md", content=home_page(config)))
    solutions = ROOT / SOLUTIONS
    if solutions.is_dir():
        for path in sorted(solutions.rglob("*.md")):
            uri = path.relative_to(ROOT).as_posix()
            files.append(File.generated(config, uri, abs_src_path=str(path)))
    files.append(File.generated(config, "assets/site.css",
                                abs_src_path=str(ROOT / "scripts" / "site.css")))
    return files


def home_page(config):
    text = (ROOT / "README.md").read_text(encoding="utf-8")
    # in meniu apare "Pagina de start"; titlul mare al paginii ramane cel din README
    return "---\ntitle: Pagina de start\n---\n\n" + rewrite_links(text, "README.md", "index.md", config)


def on_nav(nav, config, files):
    # titlurile sectiunilor din foldere; se pot schimba din mkdocs.yml (extra: titluri_sectiuni)
    titles = {SOLUTIONS: "Soluțiile exercițiilor"}
    titles.update((config.get("extra") or {}).get("titluri_sectiuni") or {})

    def rename(items):
        for item in items:
            if isinstance(item, Section):
                for folder, title in titles.items():
                    if item.title.lower() == folder.lower():
                        item.title = title
                rename(item.children)

    rename(nav.items)
    # legatura spre portal, deasupra paginilor cursului (stilul ei: a[href=portal] in site.css)
    nav.items.insert(0, Link("Toate cursurile IEEIA", portal_url(config)))
    return nav


def portal_url(config):
    org = repo_url(config).split("/")[-2]
    return f"https://{org}.github.io/"


# ---------------------------------------------------------------- continutul paginilor

def on_page_markdown(markdown, page, config, files):
    src = page.file.src_uri
    if src == "index.md":
        return markdown
    repo_path = src if src.startswith(SOLUTIONS + "/") else "docs/" + src
    text = without_code(markdown)
    if not page.meta.get("title") and not re.search(r"(?m)^# ", text):
        # pagina incepe cu un titlu de nivel 2 (ex. solutiile-anexa din Word): titlul ei in meniu
        first = re.search(r"(?m)^#{2,6} +(.+?)\s*#*$", text)
        if first:
            page.meta["title"] = first.group(1)
    markdown = rewrite_links(markdown, repo_path, src, config)
    markdown = convert_blocks(markdown)
    lesson = LESSON.match(src)
    if lesson:
        markdown = add_stage_buttons(markdown, lesson.group(1), src, config)
    return markdown


def without_code(markdown):
    """Textul fara blocurile de cod (acolo "# ..." este un comentariu, nu un titlu)."""
    out, in_fence = [], None
    for line in markdown.split("\n"):
        fence = FENCE.match(line)
        if in_fence:
            if fence and fence.group(1)[0] == in_fence[0] and len(fence.group(1)) >= len(in_fence):
                in_fence = None
        elif fence:
            in_fence = fence.group(1)
        else:
            out.append(line)
    return "\n".join(out)


def rewrite_links(text, repo_path, site_path, config):
    """Rescrie legaturile relative: cele spre pagini/fisiere ale site-ului raman relative
    (recalculate fata de locul paginii pe site), restul duc la fisierul de pe GitHub (main)."""
    base = posixpath.dirname(repo_path)
    site_dir = posixpath.dirname(site_path)

    def repl(m):
        target = m.group(2)
        if re.match(r"^([a-z]+:|#|/)", target):
            return m.group(0)
        path, sep, anchor = target.partition("#")
        resolved = posixpath.normpath(posixpath.join(base, path))
        if resolved.startswith(".."):
            return m.group(0)
        if resolved.startswith("docs/"):
            site_target = resolved[len("docs/"):]
        elif resolved.startswith(SOLUTIONS + "/") and resolved.endswith(".md"):
            site_target = resolved
        elif resolved == "README.md":
            site_target = "index.md"
        else:
            kind = "tree" if path.endswith("/") or (ROOT / resolved).is_dir() else "blob"
            url = f"{repo_url(config)}/{kind}/main/{resolved}" + (sep + anchor if sep else "")
            return m.group(1) + url + m.group(3)
        rel = posixpath.relpath(site_target, site_dir or ".")
        return m.group(1) + rel + (sep + anchor if sep else "") + m.group(3)

    # fara blocurile de cod: acolo "](" nu este o legatura
    out, in_fence = [], None
    for line in text.split("\n"):
        fence = FENCE.match(line)
        if in_fence:
            if fence and fence.group(1)[0] == in_fence[0] and len(fence.group(1)) >= len(in_fence):
                in_fence = None
        elif fence:
            in_fence = fence.group(1)
        else:
            line = LINK.sub(repl, line)
        out.append(line)
    return "\n".join(out)


def convert_blocks(markdown):
    lines = markdown.split("\n")
    out = []
    i = 0
    in_fence = None
    while i < len(lines):
        line = lines[i]
        fence = FENCE.match(line)
        if in_fence:
            out.append(line)
            if fence and fence.group(1)[0] == in_fence[0] and len(fence.group(1)) >= len(in_fence):
                in_fence = None
            i += 1
            continue
        if fence:
            in_fence = fence.group(1)
            out.append(line)
            i += 1
            continue

        alert = ALERT.match(line)
        if alert:
            body = []
            i += 1
            while i < len(lines) and lines[i].startswith(">"):
                body.append(re.sub(r"^> ?", "", lines[i]))
                i += 1
            out.extend(admonition(alert.group(1), body))
            continue

        if line.strip().startswith("<details"):
            summary = re.search(r"<summary>(.*?)</summary>", line)
            i += 1
            if not summary and i < len(lines):
                summary = re.search(r"<summary>(.*?)</summary>", lines[i])
                i += 1
            title = summary.group(1) if summary else "Detalii"
            body = []
            depth = 1
            while i < len(lines):
                s = lines[i].strip()
                if s.startswith("<details"):
                    depth += 1
                elif s.startswith("</details>"):
                    depth -= 1
                    if depth == 0:
                        break
                body.append(lines[i])
                i += 1
            i += 1
            adm_type = "success" if "solu" in title.lower() else "question"
            out.extend(collapsible("???", adm_type, title, convert_blocks("\n".join(body)).split("\n")))
            continue

        out.append(line)
        i += 1
    return "\n".join(out)


def admonition(kind, body):
    kind_type, title = KIND_DEFAULTS[kind]
    adm_type = kind_type
    while body and not body[0].strip():
        body.pop(0)
    if body:
        bold = BOLD_TITLE.match(body[0].strip())
        if bold:
            title = bold.group(1)
            body.pop(0)
            name = title.split(":")[0].strip()
            adm_type = TITLE_TYPES.get(name, kind_type)
    return collapsible("!!!", adm_type, title, convert_blocks("\n".join(body)).split("\n"))


def collapsible(marker, adm_type, title, body):
    while body and not body[0].strip():
        body.pop(0)
    while body and not body[-1].strip():
        body.pop()
    title = title.replace('"', "&quot;")
    result = ["", f'{marker} {adm_type} "{title}"', ""]
    result += [("    " + b) if b.strip() else "" for b in body]
    result.append("")
    return result


def add_stage_buttons(markdown, nn, src, config):
    repo = repo_url(config)
    tag = f"etapa-{nn}"
    buttons = [
        f"[:material-download: Codul etapei (zip)]({repo}/archive/refs/tags/{tag}.zip){{ .md-button .md-button--primary }}",
        f"[:material-file-word: Documentul Word]({repo}/releases/tag/{tag}){{ .md-button }}",
        f"[:material-github: Fișierele etapei]({repo}/tree/{tag}){{ .md-button }}",
    ]
    if int(nn) > 0:
        prev = f"etapa-{int(nn) - 1:02d}"
        buttons.append(f"[:material-compare: Ce s-a schimbat]({repo}/compare/{prev}...{tag}){{ .md-button }}")
    solution = next(iter(sorted((ROOT / SOLUTIONS).rglob(src))), None) if (ROOT / SOLUTIONS).is_dir() else None
    if solution:
        target = solution.relative_to(ROOT).as_posix()
        buttons.append(f"[:material-check-circle: Soluțiile]({target}){{ .md-button }}")
    bar = ["", '<div class="etapa" markdown>', f"Etapa `{tag}`: " + " ".join(buttons), "</div>", ""]

    lines = markdown.split("\n")
    for k, line in enumerate(lines):
        if line.startswith("# "):
            return "\n".join(lines[:k + 1] + bar + lines[k + 1:])
    return "\n".join(bar + lines)
