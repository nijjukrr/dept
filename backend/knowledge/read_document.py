"""Offline extraction. Never open embedded files, fetch URLs or execute markup."""

from html.parser import HTMLParser
from io import BytesIO
import re
from xml.etree import ElementTree
from zipfile import ZipFile


class Visible(HTMLParser):
    blocked = {
        "head",
        "script",
        "style",
        "iframe",
        "object",
        "svg",
        "template",
        "noscript",
    }

    def __init__(self):
        super().__init__()
        self.parts = []
        self.stack = []

    def handle_starttag(self, tag, attrs):
        if tag in self.blocked:
            self.stack.append(tag)
        elif tag in {
            "br",
            "p",
            "div",
            "li",
            "tr",
            "section",
            "article",
            "h1",
            "h2",
            "h3",
            "h4",
        }:
            self.parts.append("\n# " if tag in {"h1", "h2", "h3", "h4"} else "\n")

    def handle_endtag(self, tag):
        if self.stack and tag == self.stack[-1]:
            self.stack.pop()
        if tag == "td":
            self.parts.append(" ")
        elif tag in {"h1", "h2", "h3", "h4"}:
            self.parts.append("\n")

    def handle_data(self, data):
        if not self.stack:
            self.parts.append(data)


def docx(data):
    with ZipFile(BytesIO(data)) as z:
        item = z.getinfo("word/document.xml")
        if (
            item.file_size > 6_000_000
            or len(z.infolist()) > 2048
            or len(set(z.namelist())) != len(z.infolist())
        ):
            raise ValueError("Oversized Word file")
        for name in z.namelist():
            if (
                name.startswith("/")
                or "\\" in name
                or ":" in name
                or ".." in name.split("/")
                or name.lower().endswith((".bin", ".exe", ".dll", ".vbs", ".js"))
            ):
                raise ValueError("Unsupported package member")
        xml = z.read(item).decode("utf-8-sig")
    if "<!" in xml or "\x00" in xml:
        raise ValueError("Unsafe XML")
    root = ElementTree.fromstring(xml)
    if root.tag.rsplit("}", 1)[-1] != "document":
        raise ValueError("Expected a Word document")
    parts = []
    for node in root.iter():
        tag = node.tag.rsplit("}", 1)[-1]
        if tag == "t":
            parts.append(node.text or "")
        elif tag == "pStyle" and any(
            v.lower().startswith("heading") for v in node.attrib.values()
        ):
            parts.append("# ")
        elif tag in ("p", "br", "tab", "lastRenderedPageBreak"):
            page = tag == "lastRenderedPageBreak" or "page" in node.attrib.values()
            parts.append("\f" if page else "\n")
    return "".join(parts)


def parse(data, kind):
    if kind == "docx":
        text = docx(data)
    else:
        text = data.decode("utf-8-sig")
        if len(text) > 1000000 or re.search(r"[\x00-\x08\x0e-\x1f]", text):
            raise ValueError("Invalid text")
        if kind in ("html", "htm"):
            if not re.search(r"<[a-z][a-z0-9]*(?:\s[^>]*)?>", text, re.I):
                raise ValueError("Expected HTML")
            parser = Visible()
            parser.feed(text)
            parser.close()
            text = "".join(parser.parts)
        elif kind in ("md", "markdown"):
            text = re.sub(r"!?\[([^\]\n]{1,500})\]\([^)]+\)", r"\1", text)
            text = re.sub(r"(\*\*|__|\x60{1,3})", "", text)
    pages = []
    for page in text.split("\f"):
        page = "\n".join(line for line in page.splitlines() if line.strip()).strip()
        while page:
            end = 5000
            if len(page) > end:
                end = (
                    max(page.rfind("\n", 3000, end), page.rfind(" ", 3000, end), 0)
                    or end
                )
            pages.append(page[:end])
            page = page[end:].strip()
            if len(pages) > 60:
                raise ValueError("Too many pages")
    return pages
