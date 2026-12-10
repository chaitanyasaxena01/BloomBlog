import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { createHeadingIdAllocator, stripMarkup } from '../shared/blog';

export function renderSafeHtml(content: string): string {
  if (!content || typeof content !== 'string') return '';

  const trimmed = content.trim();
  const isRawHtml =
    /^<(?:p|div|h[1-6]|ul|ol|blockquote|pre|article|section|figure|table|img)\b/i.test(
      trimmed
    );

  const rawHtml = isRawHtml
    ? trimmed
    : (marked.parse(trimmed, { gfm: true, breaks: true }) as string);

  const cleanHtml = DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form'],
    FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'style'],
  });

  const allocateId = createHeadingIdAllocator();
  return cleanHtml.replace(
    /<h([23])([^>]*)>([\s\S]*?)<\/h\1>/gi,
    (_full, level: string, attrs: string, inner: string) => {
      if (/\sid=/.test(attrs)) {
        return `<h${level}${attrs}>${inner}</h${level}>`;
      }
      const id = allocateId(stripMarkup(inner));
      return `<h${level}${attrs} id="${id}">${inner}</h${level}>`;
    }
  );
}
