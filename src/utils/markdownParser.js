/**
 * Lightweight, zero-dependency Markdown parser for Mitra AI chat bubbles.
 * Converts common LLM Markdown (headings, bold/italic/inline code, bullets,
 * numbered lists, blockquotes, dividers, paragraphs) into structured blocks
 * and spans so no raw `#` or `**` markers leak into the mobile UI.
 */

function stripUnmatchedBoldMarkers(text) {
  // Remove stray unmatched double-asterisks/underscores if an LLM response was truncated.
  let out = String(text ?? "");
  const boldMatches = out.match(/\*\*/g);
  if (boldMatches && boldMatches.length % 2 === 1) {
    out = out.replace(/\*\*/g, "");
  }
  return out;
}

export function normalizeInlineLinks(text) {
  return String(text ?? "").replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1 ($2)");
}

export function parseInlineMarkdown(rawText) {
  const cleanText = stripUnmatchedBoldMarkers(normalizeInlineLinks(rawText));
  if (!cleanText) return [];

  const tokens = [];
  // Match **bold**, __bold__, `code`, or *italic* (without matching bare multiplication spacing)
  const pattern = /(\*\*([^*]+?)\*\*|__([^_]+?)__|`([^`]+?)`|\*(?!\s)([^*]+?)(?<!\s)\*)/g;

  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(cleanText)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        type: "text",
        text: cleanText.slice(lastIndex, match.index),
      });
    }

    if (match[2] !== undefined) {
      tokens.push({ type: "bold", text: match[2] });
    } else if (match[3] !== undefined) {
      tokens.push({ type: "bold", text: match[3] });
    } else if (match[4] !== undefined) {
      tokens.push({ type: "code", text: match[4] });
    } else if (match[5] !== undefined) {
      tokens.push({ type: "italic", text: match[5] });
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < cleanText.length) {
    tokens.push({
      type: "text",
      text: cleanText.slice(lastIndex),
    });
  }

  return tokens;
}

export function parseMarkdownBlocks(rawMarkdown) {
  if (typeof rawMarkdown !== "string") return [];
  const normalized = rawMarkdown.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const lines = normalized.split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^\s{0,3}([-*_]){3,}\s*$/.test(line)) {
      blocks.push({ type: "divider" });
      i += 1;
      continue;
    }

    // ATX Heading (# to ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+?)\s*#*$/);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        spans: parseInlineMarkdown(headingMatch[2]),
      });
      i += 1;
      continue;
    }

    // Blockquote (group consecutive > lines)
    if (/^\s*>\s?/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        const cleaned = lines[i].replace(/^\s*>\s?/, "").trim();
        if (cleaned) quoteLines.push(cleaned);
        i += 1;
      }
      if (quoteLines.length > 0) {
        blocks.push({
          type: "blockquote",
          spans: parseInlineMarkdown(quoteLines.join(" ")),
        });
      }
      continue;
    }

    // Unordered bullet list (-, *, •)
    const bulletMatch = line.match(/^(\s{0,6})[-*•]\s+(.+)$/);
    if (bulletMatch) {
      const items = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\s{0,6})[-*•]\s+(.+)$/);
        if (!m) break;
        const itemLines = [m[2].trim()];
        const indent = Math.floor(m[1].length / 2);
        i += 1;
        // Consume wrapped indented continuation lines
        while (
          i < lines.length &&
          lines[i].trim() !== "" &&
          !/^(\s{0,6})[-*•]\s+/.test(lines[i]) &&
          !/^(\s{0,6})(\d+)[.)]\s+/.test(lines[i]) &&
          !/^\s*(#{1,4})\s+/.test(lines[i]) &&
          !/^\s*>\s?/.test(lines[i])
        ) {
          itemLines.push(lines[i].trim());
          i += 1;
        }
        items.push({
          indent,
          spans: parseInlineMarkdown(itemLines.join(" ")),
        });
      }
      blocks.push({ type: "bulletList", items });
      continue;
    }

    // Ordered numbered list (1. or 1))
    const numberedMatch = line.match(/^(\s{0,6})(\d+)[.)]\s+(.+)$/);
    if (numberedMatch) {
      const items = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\s{0,6})(\d+)[.)]\s+(.+)$/);
        if (!m) break;
        const itemLines = [m[3].trim()];
        const indent = Math.floor(m[1].length / 2);
        const number = m[2];
        i += 1;
        while (
          i < lines.length &&
          lines[i].trim() !== "" &&
          !/^(\s{0,6})[-*•]\s+/.test(lines[i]) &&
          !/^(\s{0,6})(\d+)[.)]\s+/.test(lines[i]) &&
          !/^\s*(#{1,4})\s+/.test(lines[i]) &&
          !/^\s*>\s?/.test(lines[i])
        ) {
          itemLines.push(lines[i].trim());
          i += 1;
        }
        items.push({
          number,
          indent,
          spans: parseInlineMarkdown(itemLines.join(" ")),
        });
      }
      blocks.push({ type: "numberedList", items });
      continue;
    }

    // Paragraph (coalesce consecutive plain lines)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^\s{0,3}([-*_]){3,}\s*$/.test(lines[i]) &&
      !/^\s*(#{1,4})\s+/.test(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !/^(\s{0,6})[-*•]\s+/.test(lines[i]) &&
      !/^(\s{0,6})(\d+)[.)]\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({
        type: "paragraph",
        spans: parseInlineMarkdown(paraLines.join(" ")),
      });
    }
  }

  return blocks;
}
