"use client";

import { useRef } from "react";
import { field } from "../../../ui";

const BLOCKS = new Set(["P", "DIV", "LI", "H1", "H2", "H3", "H4", "H5", "H6", "TR", "BLOCKQUOTE", "PRE", "SECTION", "ARTICLE", "UL", "OL", "TABLE"]);

/** Formatted clipboard (Word, Google Docs, web pages) -> plain text with one line per paragraph. */
function htmlToText(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  let out = "";
  const walk = (n: Node) => {
    if (n.nodeType === Node.TEXT_NODE) {
      out += (n.textContent ?? "").replace(/\s+/g, " ");
      return;
    }
    if (n.nodeType !== Node.ELEMENT_NODE) return;
    const el = n as Element;
    if (el.tagName === "BR") {
      out += "\n";
      return;
    }
    if (el.tagName === "STYLE" || el.tagName === "SCRIPT") return;
    const block = BLOCKS.has(el.tagName);
    if (block) out += "\n";
    if (el.tagName === "LI") out += "• ";
    el.childNodes.forEach(walk);
    if (block) out += "\n";
  };
  doc.body.childNodes.forEach(walk);
  return out
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n\n");
}

const lineCount = (s: string) => s.split("\n").filter((l) => l.trim()).length;

export function LegalEditor({ name, value }: { name: string; value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  return (
    <textarea
      ref={ref}
      name={name}
      defaultValue={value}
      rows={24}
      className={`${field} font-mono leading-relaxed`}
      onPaste={(e) => {
        const plain = e.clipboardData.getData("text/plain");
        const html = e.clipboardData.getData("text/html");
        if (!html) return;
        const fromHtml = htmlToText(html);
        // some sources put no line breaks in the plain text: use the formatted copy when it has more paragraphs
        if (lineCount(fromHtml) <= lineCount(plain)) return;
        e.preventDefault();
        const ta = ref.current!;
        ta.setRangeText(fromHtml, ta.selectionStart, ta.selectionEnd, "end");
        ta.dispatchEvent(new Event("input", { bubbles: true }));
      }}
    />
  );
}
