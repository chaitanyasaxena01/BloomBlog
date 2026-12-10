import {
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import parse from 'html-react-parser';
import {
  Bold,
  CheckSquare,
  Code2,
  Columns2,
  Eye,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  Minus,
  PenLine,
  Quote,
  Sparkles,
  Table2,
} from 'lucide-react';
import { renderSafeHtml } from '../lib/markdown';
import {
  countWords,
  estimateReadingTime,
  extractHeadings,
} from '../shared/blog';

export type StudioViewMode = 'write' | 'split' | 'preview';

export interface MarkdownStudioProps {
  value: string;
  onChange: (next: string) => void;
  onUploadImage?: (file: File) => Promise<string>;
  onSaveShortcut?: () => void;
  placeholder?: string;
}

interface SlashCommand {
  id: string;
  label: string;
  hint: string;
  keywords: string[];
  snippet: string;
  cursorOffset?: number;
}

const SLASH_COMMANDS: SlashCommand[] = [
  {
    id: 'h2',
    label: 'Section Heading',
    hint: 'Large H2 heading (adds to Table of Contents)',
    keywords: ['h2', 'heading', 'section', 'title'],
    snippet: '## Section heading\n\n',
  },
  {
    id: 'h3',
    label: 'Subheading',
    hint: 'Compact H3 subheading',
    keywords: ['h3', 'subheading'],
    snippet: '### Subheading\n\n',
  },
  {
    id: 'quote',
    label: 'Pull Quote',
    hint: 'Highlighted editorial blockquote',
    keywords: ['quote', 'blockquote', 'callout'],
    snippet: '> Memorable quote or key takeaway.\n\n',
  },
  {
    id: 'code',
    label: 'Code Block',
    hint: 'Fenced syntax block with copy button',
    keywords: ['code', 'snippet', 'pre', 'ts'],
    snippet: '```ts\n// code here\n```\n\n',
  },
  {
    id: 'list',
    label: 'Bullet List',
    hint: 'Unordered list items',
    keywords: ['list', 'bullet', 'ul'],
    snippet: '- First point\n- Second point\n- Third point\n\n',
  },
  {
    id: 'checklist',
    label: 'Checklist',
    hint: 'Actionable task checkboxes',
    keywords: ['check', 'todo', 'task'],
    snippet: '- [ ] First item\n- [ ] Second item\n\n',
  },
  {
    id: 'table',
    label: 'Comparison Table',
    hint: 'Clean Markdown table',
    keywords: ['table', 'grid', 'compare'],
    snippet: '| Option | Benefit |\n| --- | --- |\n| Item A | Fast |\n| Item B | Simple |\n\n',
  },
  {
    id: 'divider',
    label: 'Section Divider',
    hint: 'Horizontal thematic break',
    keywords: ['divider', 'hr', 'line', 'break'],
    snippet: '\n---\n\n',
  },
  {
    id: 'image',
    label: 'Upload Image',
    hint: 'Insert an inline image from your device',
    keywords: ['image', 'img', 'photo', 'picture'],
    snippet: '',
  },
];

export default function MarkdownStudio({
  value,
  onChange,
  onUploadImage,
  onSaveShortcut,
  placeholder = 'Write your story in Markdown... Type "/" on a new line for blocks, or drag & drop images directly here.',
}: MarkdownStudioProps) {
  const [viewMode, setViewMode] = useState<StudioViewMode>('write');
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState('');
  const [slashStart, setSlashStart] = useState(0);
  const [slashIndex, setSlashIndex] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [dragOver, setDragOver] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredCommands = useMemo(() => {
    const q = slashQuery.trim().toLowerCase();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.keywords.some((k) => k.includes(q))
    );
  }, [slashQuery]);

  const wordCount = useMemo(() => countWords(value), [value]);
  const readMinutes = useMemo(() => estimateReadingTime(value), [value]);
  const headingCount = useMemo(() => extractHeadings(value).length, [value]);
  const previewHtml = useMemo(
    () => (viewMode === 'write' ? '' : renderSafeHtml(value)),
    [value, viewMode]
  );

  const replaceRange = (
    start: number,
    end: number,
    replacement: string,
    selectStartOffset?: number,
    selectEndOffset?: number
  ) => {
    const next = value.slice(0, start) + replacement + value.slice(end);
    onChange(next);
    window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      const s =
        selectStartOffset !== undefined
          ? start + selectStartOffset
          : start + replacement.length;
      const e =
        selectEndOffset !== undefined
          ? start + selectEndOffset
          : s;
      el.setSelectionRange(s, e);
    });
  };

  const wrapSelection = (before: string, after: string, fallbackText: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${before}${fallbackText}${after}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = value.slice(start, end) || fallbackText;
    const inserted = `${before}${selected}${after}`;
    replaceRange(start, end, inserted, before.length, before.length + selected.length);
  };

  const insertBlock = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${value.endsWith('\n') || !value ? '' : '\n\n'}${snippet}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const prefix = start > 0 && value[start - 1] !== '\n' ? '\n\n' : '';
    replaceRange(start, end, `${prefix}${snippet}`);
  };

  const handleImageFile = async (file: File) => {
    if (!onUploadImage) return;
    if (!file.type.startsWith('image/')) {
      setUploadError('Only image files can be dropped into the editor.');
      return;
    }
    setUploadError('');
    setUploading(true);
    try {
      const url = await onUploadImage(file);
      const alt = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      insertBlock(`![${alt || 'image'}](${url})\n\n`);
    } catch {
      setUploadError('Image upload failed. Make sure the API is running.');
    } finally {
      setUploading(false);
    }
  };

  const executeSlashCommand = (cmd: SlashCommand) => {
    const el = textareaRef.current;
    const cursorPos = el ? el.selectionStart : value.length;
    setSlashOpen(false);
    setSlashQuery('');
    setSlashIndex(0);

    if (cmd.id === 'image') {
      replaceRange(slashStart, cursorPos, '');
      fileInputRef.current?.click();
      return;
    }

    replaceRange(slashStart, cursorPos, cmd.snippet);
  };

  const handleTextChange = (nextValue: string, cursorPos: number) => {
    onChange(nextValue);

    const lineStart = nextValue.lastIndexOf('\n', cursorPos - 1) + 1;
    const currentLineUpToCursor = nextValue.slice(lineStart, cursorPos);
    const slashMatch = /^\/([a-zA-Z0-9-]*)$/.exec(currentLineUpToCursor);
    if (slashMatch) {
      setSlashOpen(true);
      setSlashStart(lineStart);
      setSlashQuery(slashMatch[1]);
      setSlashIndex(0);
    } else if (slashOpen) {
      setSlashOpen(false);
      setSlashQuery('');
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onSaveShortcut?.();
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
      e.preventDefault();
      wrapSelection('**', '**', 'bold text');
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
      e.preventDefault();
      wrapSelection('*', '*', 'italic text');
      return;
    }

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      wrapSelection('[', '](https://)', 'link text');
      return;
    }

    if (slashOpen && filteredCommands.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashIndex((prev) => (prev + 1) % filteredCommands.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashIndex(
          (prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length
        );
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        executeSlashCommand(filteredCommands[slashIndex] ?? filteredCommands[0]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSlashOpen(false);
        return;
      }
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      replaceRange(el.selectionStart, el.selectionEnd, '  ');
    }
  };

  const handleDrop = (e: DragEvent<HTMLTextAreaElement>) => {
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      e.preventDefault();
      setDragOver(false);
      void handleImageFile(file);
    } else {
      setDragOver(false);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void handleImageFile(file);
          return;
        }
      }
    }
  };

  const toolbarBtn =
    'inline-flex h-8 w-8 items-center justify-center rounded-lg text-secondary-600 dark:text-secondary-300 hover:bg-secondary-100 dark:hover:bg-secondary-800 hover:text-secondary-900 dark:hover:text-secondary-50 transition-colors';

  return (
    <div className="rounded-2xl border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-secondary-200 dark:border-secondary-800 bg-secondary-50/80 dark:bg-secondary-950/60 px-3 py-2">
        <div className="flex flex-wrap items-center gap-0.5">
          <button
            type="button"
            title="Heading 2"
            onClick={() => insertBlock('## Section heading\n\n')}
            className={toolbarBtn}
          >
            <Heading2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Heading 3"
            onClick={() => insertBlock('### Subheading\n\n')}
            className={toolbarBtn}
          >
            <Heading3 className="h-4 w-4" />
          </button>
          <span className="mx-1 h-4 w-px bg-secondary-200 dark:bg-secondary-800" />
          <button
            type="button"
            title="Bold (Cmd+B)"
            onClick={() => wrapSelection('**', '**', 'bold text')}
            className={toolbarBtn}
          >
            <Bold className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Italic (Cmd+I)"
            onClick={() => wrapSelection('*', '*', 'italic text')}
            className={toolbarBtn}
          >
            <Italic className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Link (Cmd+K)"
            onClick={() => wrapSelection('[', '](https://)', 'link text')}
            className={toolbarBtn}
          >
            <Link2 className="h-4 w-4" />
          </button>
          <span className="mx-1 h-4 w-px bg-secondary-200 dark:bg-secondary-800" />
          <button
            type="button"
            title="Quote"
            onClick={() => insertBlock('> Key takeaway\n\n')}
            className={toolbarBtn}
          >
            <Quote className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Code Block"
            onClick={() => insertBlock('```ts\n\n```\n')}
            className={toolbarBtn}
          >
            <Code2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Bullet List"
            onClick={() => insertBlock('- First item\n- Second item\n\n')}
            className={toolbarBtn}
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Checklist"
            onClick={() => insertBlock('- [ ] First task\n- [ ] Second task\n\n')}
            className={toolbarBtn}
          >
            <CheckSquare className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Table"
            onClick={() =>
              insertBlock('| Column A | Column B |\n| --- | --- |\n| Value 1 | Value 2 |\n\n')
            }
            className={toolbarBtn}
          >
            <Table2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Divider"
            onClick={() => insertBlock('---\n\n')}
            className={toolbarBtn}
          >
            <Minus className="h-4 w-4" />
          </button>
          {onUploadImage && (
            <>
              <span className="mx-1 h-4 w-px bg-secondary-200 dark:bg-secondary-800" />
              <button
                type="button"
                title="Insert image"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className={`${toolbarBtn} disabled:opacity-50`}
              >
                <ImagePlus className="h-4 w-4" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void handleImageFile(file);
                  }
                  e.target.value = '';
                }}
              />
            </>
          )}
        </div>

        <div className="inline-flex items-center rounded-lg border border-secondary-200 dark:border-secondary-800 bg-white dark:bg-secondary-900 p-0.5 text-xs font-medium">
          <button
            type="button"
            onClick={() => setViewMode('write')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors ${
              viewMode === 'write'
                ? 'bg-secondary-900 text-white dark:bg-secondary-100 dark:text-secondary-900'
                : 'text-secondary-600 dark:text-secondary-400 hover:text-secondary-900 dark:hover:text-secondary-100'
            }`}
          >
            <PenLine className="h-3.5 w-3.5" />
            Write
          </button>
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`hidden md:inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors ${
              viewMode === 'split'
                ? 'bg-secondary-900 text-white dark:bg-secondary-100 dark:text-secondary-900'
                : 'text-secondary-600 dark:text-secondary-400 hover:text-secondary-900 dark:hover:text-secondary-100'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            Split
          </button>
          <button
            type="button"
            onClick={() => setViewMode('preview')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors ${
              viewMode === 'preview'
                ? 'bg-secondary-900 text-white dark:bg-secondary-100 dark:text-secondary-900'
                : 'text-secondary-600 dark:text-secondary-400 hover:text-secondary-900 dark:hover:text-secondary-100'
            }`}
          >
            <Eye className="h-3.5 w-3.5" />
            Preview
          </button>
        </div>
      </div>

      {slashOpen && filteredCommands.length > 0 && (
        <div
          role="listbox"
          aria-label="Slash commands"
          className="border-b border-primary-200 dark:border-primary-900 bg-primary-50/70 dark:bg-primary-950/40 px-3 py-2"
        >
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-primary-700 dark:text-primary-300">
            <Sparkles className="h-3.5 w-3.5" />
            Insert block (Up/Down + Enter)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5">
            {filteredCommands.map((cmd, idx) => (
              <button
                key={cmd.id}
                type="button"
                role="option"
                aria-selected={idx === slashIndex}
                onMouseDown={(e) => {
                  e.preventDefault();
                  executeSlashCommand(cmd);
                }}
                className={`rounded-lg px-2.5 py-2 text-left transition-colors ${
                  idx === slashIndex
                    ? 'bg-primary-600 text-white'
                    : 'bg-white dark:bg-secondary-900 text-secondary-800 dark:text-secondary-200 hover:bg-primary-100/70 dark:hover:bg-secondary-800'
                }`}
              >
                <div className="text-xs font-semibold">{cmd.label}</div>
                <div
                  className={`text-[11px] truncate ${
                    idx === slashIndex
                      ? 'text-primary-100'
                      : 'text-secondary-500 dark:text-secondary-400'
                  }`}
                >
                  {cmd.hint}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {uploadError && (
        <div className="border-b border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-2 text-xs text-red-700 dark:text-red-300">
          {uploadError}
        </div>
      )}

      <div
        className={`grid ${
          viewMode === 'split' ? 'grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-secondary-200 dark:divide-secondary-800' : 'grid-cols-1'
        }`}
      >
        {viewMode !== 'preview' && (
          <div className="relative">
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => handleTextChange(e.target.value, e.target.selectionStart)}
              onKeyDown={handleKeyDown}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              onPaste={handlePaste}
              placeholder={placeholder}
              rows={20}
              aria-label="Post Markdown content"
              className={`block min-h-[460px] w-full resize-y bg-transparent p-5 font-mono text-[14.5px] leading-7 text-secondary-900 dark:text-secondary-100 placeholder:text-secondary-400 outline-none ${
                dragOver ? 'ring-2 ring-inset ring-primary-500 bg-primary-50/30 dark:bg-primary-950/20' : ''
              }`}
            />
            {uploading && (
              <div className="absolute bottom-3 right-3 rounded-lg bg-secondary-900/90 px-3 py-1.5 text-xs font-medium text-white">
                Uploading image...
              </div>
            )}
          </div>
        )}

        {viewMode !== 'write' && (
          <div className="min-h-[460px] p-6 overflow-y-auto bg-[#fafaf8]/60 dark:bg-[#141413]">
            {value.trim() ? (
              <div className="editorial-prose prose prose-stone dark:prose-invert max-w-none font-serif prose-headings:font-serif">
                {parse(previewHtml)}
              </div>
            ) : (
              <p className="text-sm italic text-secondary-400">
                Your live editorial preview appears here as you write.
              </p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-secondary-200 dark:border-secondary-800 bg-secondary-50/80 dark:bg-secondary-950/60 px-4 py-2 text-xs text-secondary-500 dark:text-secondary-400">
        <div className="flex items-center gap-4">
          <span>
            <strong className="font-semibold text-secondary-700 dark:text-secondary-200">
              {wordCount}
            </strong>{' '}
            {wordCount === 1 ? 'word' : 'words'}
          </span>
          <span>{readMinutes} min read</span>
          <span>
            {headingCount} {headingCount === 1 ? 'section' : 'sections'}
          </span>
        </div>
        <span className="hidden sm:inline">
          Type <kbd className="rounded border border-secondary-300 dark:border-secondary-700 px-1 font-mono text-[11px]">/</kbd> on a new line for blocks &middot; <kbd className="rounded border border-secondary-300 dark:border-secondary-700 px-1 font-mono text-[11px]">⌘S</kbd> to save
        </span>
      </div>
    </div>
  );
}
