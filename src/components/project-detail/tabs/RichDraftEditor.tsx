import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  ChapterFormatting,
  EditorFontFamily,
  LineSpacingPreset,
  ParagraphSpacingPreset,
  TextAlignment,
} from '../../../types';
import {
  extractPlainTextFromHtml,
  getFontFamilyCss,
  getParagraphGapPx,
  normalizeChapterFormatting,
  plainTextToRichHtml,
  sanitizeRichHtml,
} from '../../../utils/richText';
import { TranslationKey } from '../../../utils/i18n';
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Quote,
  Undo2,
  Redo2,
  RemoveFormatting,
  IndentIncrease,
  IndentDecrease,
} from 'lucide-react';

interface RichDraftEditorProps {
  chapterId: string;
  initialHtml: string;
  formatting: ChapterFormatting;
  placeholder: string;
  ariaLabel: string;
  isTall: boolean;
  onContentChange: (next: { html: string; text: string }) => void;
  onFormattingChange: (next: ChapterFormatting) => void;
  onBlur: () => void;
  t: (key: TranslationKey) => string;
}

interface ActiveFormats {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  unorderedList: boolean;
  orderedList: boolean;
  align: TextAlignment;
}

export const RichDraftEditor: React.FC<RichDraftEditorProps> = ({
  chapterId,
  initialHtml,
  formatting,
  placeholder,
  ariaLabel,
  isTall,
  onContentChange,
  onFormattingChange,
  onBlur,
  t,
}) => {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastAppliedChapterIdRef = useRef<string | null>(null);
  const lastEmittedHtmlRef = useRef<string>(initialHtml);
  const isFocusedRef = useRef(false);

  const normalizedFmt = normalizeChapterFormatting(formatting);

  const [isEmpty, setIsEmpty] = useState<boolean>(
    () => extractPlainTextFromHtml(initialHtml).length === 0
  );

  const [activeFormats, setActiveFormats] = useState<ActiveFormats>({
    bold: false,
    italic: false,
    underline: false,
    strike: false,
    unorderedList: false,
    orderedList: false,
    align: normalizedFmt.textAlign,
  });

  // Hydrate contentEditable safely when switching chapters or receiving non-local updates
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;

    const isChapterSwitch = lastAppliedChapterIdRef.current !== chapterId;
    const isExternalSync = !isFocusedRef.current && initialHtml !== lastEmittedHtmlRef.current;

    if (isChapterSwitch || isExternalSync) {
      const safeHtml = sanitizeRichHtml(initialHtml);
      el.innerHTML = safeHtml;
      lastAppliedChapterIdRef.current = chapterId;
      lastEmittedHtmlRef.current = safeHtml;
      setIsEmpty(extractPlainTextFromHtml(safeHtml).length === 0);
    }
  }, [chapterId, initialHtml]);

  // Keep default paragraph alignment synced in toolbar state when chapter formatting changes
  useEffect(() => {
    if (!isFocusedRef.current) {
      setActiveFormats((prev) => ({ ...prev, align: normalizedFmt.textAlign }));
    }
  }, [normalizedFmt.textAlign]);

  const refreshActiveFormats = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) return;

    let currentAlign: TextAlignment = normalizedFmt.textAlign;
    let node: Node | null = sel.anchorNode;
    while (node && node !== el) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const inlineAlign = (node as HTMLElement).style?.textAlign?.toLowerCase();
        if (
          inlineAlign === 'left' ||
          inlineAlign === 'center' ||
          inlineAlign === 'right' ||
          inlineAlign === 'justify'
        ) {
          currentAlign = inlineAlign;
          break;
        }
      }
      node = node.parentNode;
    }

    try {
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        strike: document.queryCommandState('strikeThrough'),
        unorderedList: document.queryCommandState('insertUnorderedList'),
        orderedList: document.queryCommandState('insertOrderedList'),
        align: currentAlign,
      });
    } catch {
      // Ignore queryCommandState errors on detached ranges
    }
  }, [normalizedFmt.textAlign]);

  useEffect(() => {
    const handleSelectionChange = () => {
      if (isFocusedRef.current) {
        refreshActiveFormats();
      }
    };
    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, [refreshActiveFormats]);

  const emitEditorChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const sanitized = sanitizeRichHtml(el.innerHTML);
    const plainText = extractPlainTextFromHtml(sanitized);
    lastEmittedHtmlRef.current = sanitized;
    setIsEmpty(plainText.length === 0);
    onContentChange({ html: sanitized, text: plainText });
  }, [onContentChange]);

  const focusEditor = () => {
    editorRef.current?.focus();
  };

  const execFormat = (command: string, value?: string) => {
    focusEditor();
    try {
      document.execCommand('defaultParagraphSeparator', false, 'p');
      document.execCommand(command, false, value);
    } catch {
      // Ignore unsupported execCommand calls
    }
    emitEditorChange();
    refreshActiveFormats();
  };

  const findEnclosingBlock = (node: Node | null, root: HTMLElement): HTMLElement | null => {
    let curr: Node | null = node;
    while (curr && curr !== root) {
      if (curr.nodeType === Node.ELEMENT_NODE) {
        const tag = (curr as HTMLElement).tagName.toLowerCase();
        if (tag === 'p' || tag === 'div' || tag === 'blockquote' || tag === 'li') {
          return curr as HTMLElement;
        }
      }
      curr = curr.parentNode;
    }
    return null;
  };

  // Word-style paragraph alignment:
  // - If user selected a specific passage, align the selected paragraph(s).
  // - Otherwise update the chapter's paragraph alignment setting (so the whole chapter & printed version match immediately).
  const handleAlign = (align: TextAlignment) => {
    const el = editorRef.current;
    const sel = window.getSelection();
    const hasPartialRangeSelection =
      Boolean(el && sel && sel.rangeCount > 0 && !sel.isCollapsed && el.contains(sel.anchorNode));

    if (hasPartialRangeSelection && el && sel) {
      const selectedText = sel.toString().trim();
      const totalText = extractPlainTextFromHtml(el.innerHTML).trim();
      const isWholeDocumentSelected =
        totalText.length === 0 || selectedText.length >= totalText.length - 1;

      if (!isWholeDocumentSelected) {
        const cmdMap: Record<TextAlignment, string> = {
          left: 'justifyLeft',
          center: 'justifyCenter',
          right: 'justifyRight',
          justify: 'justifyFull',
        };
        execFormat(cmdMap[align]);
        setActiveFormats((prev) => ({ ...prev, align }));
        return;
      }
    }

    // Apply across the chapter and clear conflicting inline text-align on blocks so print & screen stay unified
    if (el) {
      el.querySelectorAll<HTMLElement>('p, div, blockquote, li').forEach((block) => {
        if (block.style.textAlign) {
          block.style.removeProperty('text-align');
        }
      });
      emitEditorChange();
    }

    onFormattingChange({
      ...normalizedFmt,
      textAlign: align,
    });
    setActiveFormats((prev) => ({ ...prev, align }));
  };

  const handleBlockquoteToggle = () => {
    const el = editorRef.current;
    if (!el) return;
    focusEditor();
    const sel = window.getSelection();
    const block = sel && sel.rangeCount > 0 ? findEnclosingBlock(sel.anchorNode, el) : null;
    if (block && block.tagName.toLowerCase() === 'blockquote') {
      execFormat('formatBlock', 'p');
    } else {
      execFormat('formatBlock', 'blockquote');
    }
  };

  const handleBlockIndentStep = (deltaPx: number) => {
    const el = editorRef.current;
    if (!el) return;
    focusEditor();
    const sel = window.getSelection();
    const block = sel && sel.rangeCount > 0 ? findEnclosingBlock(sel.anchorNode, el) : null;
    if (!block) {
      // Adjust chapter first-line indent when no specific block is focused
      const nextIndent = Math.max(0, Math.min(48, normalizedFmt.firstLineIndentPx + deltaPx));
      onFormattingChange({ ...normalizedFmt, firstLineIndentPx: nextIndent });
      return;
    }

    const currentMargin = parseInt(block.style.marginLeft || '0', 10) || 0;
    const nextMargin = Math.max(0, Math.min(144, currentMargin + deltaPx));
    if (nextMargin === 0) {
      block.style.removeProperty('margin-left');
    } else {
      block.style.marginLeft = `${nextMargin}px`;
    }
    emitEditorChange();
  };

  // Handle Enter key cleanly: always split into a proper <p data-indented="true">
  // with automatic 5-6px (default 6px) first-line indent
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = editorRef.current;
    if (!el) return;

    // Keyboard shortcuts (Ctrl/Cmd + B / I / U)
    if ((e.ctrlKey || e.metaKey) && !e.altKey) {
      const k = e.key.toLowerCase();
      if (k === 'b') {
        e.preventDefault();
        execFormat('bold');
        return;
      }
      if (k === 'i') {
        e.preventDefault();
        execFormat('italic');
        return;
      }
      if (k === 'u') {
        e.preventDefault();
        execFormat('underline');
        return;
      }
    }

    // Tab key adjusts paragraph first-line indent instead of tabbing focus out of the manuscript
    if (e.key === 'Tab') {
      e.preventDefault();
      const sel = window.getSelection();
      const block = sel && sel.rangeCount > 0 ? findEnclosingBlock(sel.anchorNode, el) : null;
      if (block && block.tagName.toLowerCase() === 'p') {
        const currentIndent = parseInt(block.style.textIndent || '0', 10) || (block.getAttribute('data-indented') === 'true' ? normalizedFmt.firstLineIndentPx : 0);
        if (e.shiftKey) {
          block.style.textIndent = '0px';
          block.removeAttribute('data-indented');
        } else {
          const step = Math.max(6, normalizedFmt.firstLineIndentPx || 6);
          block.style.textIndent = `${Math.min(48, currentIndent + step)}px`;
          block.setAttribute('data-indented', 'true');
        }
        emitEditorChange();
      }
      return;
    }

    // Automatic indented paragraph on Enter (without Shift)
    if (e.key === 'Enter' && !e.shiftKey) {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;

      const block = findEnclosingBlock(sel.anchorNode, el);
      // Let browser manage list items naturally inside <ul>/<ol>
      if (block && block.tagName.toLowerCase() === 'li') {
        return;
      }

      e.preventDefault();
      const range = sel.getRangeAt(0);
      range.deleteContents();

      // If text is directly inside editor root (no enclosing <p>), wrap current content into a <p> first
      let currentParagraph = block;
      if (!currentParagraph) {
        const p = document.createElement('p');
        const beforeRange = document.createRange();
        beforeRange.setStart(el, 0);
        beforeRange.setEnd(range.startContainer, range.startOffset);
        const beforeFrag = beforeRange.extractContents();

        const afterRange = document.createRange();
        afterRange.setStart(range.startContainer, range.startOffset);
        afterRange.setEnd(el, el.childNodes.length);
        const afterFrag = afterRange.extractContents();

        p.appendChild(beforeFrag);
        if (!p.textContent?.trim() && p.childNodes.length === 0) {
          p.appendChild(document.createElement('br'));
        }

        const nextP = document.createElement('p');
        nextP.setAttribute('data-indented', 'true');
        if (normalizedFmt.firstLineIndentPx > 0) {
          nextP.style.textIndent = `${normalizedFmt.firstLineIndentPx}px`;
        }
        nextP.appendChild(afterFrag);
        if (!nextP.textContent && nextP.childNodes.length === 0) {
          nextP.appendChild(document.createElement('br'));
        }

        el.innerHTML = '';
        el.appendChild(p);
        el.appendChild(nextP);

        const newRange = document.createRange();
        newRange.setStart(nextP, 0);
        newRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(newRange);

        emitEditorChange();
        refreshActiveFormats();
        return;
      }

      // Split the enclosing paragraph at caret
      const tailRange = document.createRange();
      tailRange.setStart(range.endContainer, range.endOffset);
      tailRange.setEnd(currentParagraph, currentParagraph.childNodes.length);
      const tailContent = tailRange.extractContents();

      if (!currentParagraph.textContent && currentParagraph.querySelectorAll('br').length === 0) {
        currentParagraph.appendChild(document.createElement('br'));
      }

      const newParagraph = document.createElement('p');
      newParagraph.setAttribute('data-indented', 'true');
      if (normalizedFmt.firstLineIndentPx > 0) {
        newParagraph.style.textIndent = `${normalizedFmt.firstLineIndentPx}px`;
      }
      // Preserve explicit per-paragraph alignment if the author set one on the previous paragraph
      if (currentParagraph.style.textAlign) {
        newParagraph.style.textAlign = currentParagraph.style.textAlign;
      }

      newParagraph.appendChild(tailContent);
      // Clean empty trailing <br> duplication or add placeholder <br> for empty line cursor
      if (newParagraph.childNodes.length === 0) {
        newParagraph.appendChild(document.createElement('br'));
      }

      currentParagraph.insertAdjacentElement('afterend', newParagraph);

      const nextCaret = document.createRange();
      nextCaret.setStart(newParagraph, 0);
      nextCaret.collapse(true);
      sel.removeAllRanges();
      sel.addRange(nextCaret);

      emitEditorChange();
      refreshActiveFormats();
    }
  };

  // Sanitize pasted HTML/text so external Word/web styles & unsafe tags never pollute the draft
  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const htmlData = e.clipboardData.getData('text/html');
    const plainData = e.clipboardData.getData('text/plain');

    let safeToInsert = '';
    if (htmlData && htmlData.trim()) {
      safeToInsert = sanitizeRichHtml(htmlData);
    } else if (plainData) {
      safeToInsert = plainTextToRichHtml(plainData);
    }

    if (!safeToInsert) return;

    try {
      document.execCommand('insertHTML', false, safeToInsert);
    } catch {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        range.insertNode(document.createTextNode(plainData));
      }
    }
    emitEditorChange();
    refreshActiveFormats();
  };

  const handleFormattingUpdate = (patch: Partial<ChapterFormatting>) => {
    const nextFmt = normalizeChapterFormatting({ ...normalizedFmt, ...patch });
    // If the user changes the first-line indent preset, update indented paragraphs in DOM too
    if (patch.firstLineIndentPx !== undefined && editorRef.current) {
      const el = editorRef.current;
      el.querySelectorAll<HTMLElement>('p').forEach((p, idx) => {
        if (idx > 0 || p.getAttribute('data-indented') === 'true') {
          if (nextFmt.firstLineIndentPx > 0) {
            p.style.textIndent = `${nextFmt.firstLineIndentPx}px`;
            p.setAttribute('data-indented', 'true');
          } else {
            p.style.removeProperty('text-indent');
            p.removeAttribute('data-indented');
          }
        }
      });
      emitEditorChange();
    }
    onFormattingChange(nextFmt);
  };

  const toolbarBtnClass = (active = false) =>
    `inline-flex items-center justify-center w-7 h-7 rounded-md transition-colors shrink-0 ${
      active
        ? 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 shadow-2xs'
        : 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/75 dark:hover:bg-neutral-800 hover:text-neutral-900 dark:hover:text-neutral-100'
    }`;

  const editorStyle = {
    '--editor-font-family': getFontFamilyCss(normalizedFmt.fontFamily),
    '--editor-font-size': `${normalizedFmt.fontSizePx}px`,
    '--editor-line-height': String(normalizedFmt.lineHeight),
    '--editor-text-align': normalizedFmt.textAlign,
    '--editor-para-gap': `${getParagraphGapPx(normalizedFmt.paragraphSpacing)}px`,
    '--editor-first-indent': `${normalizedFmt.firstLineIndentPx}px`,
  } as React.CSSProperties;

  return (
    <div className="w-full">
      {/* Simple Word-Style Formatting Toolbar */}
      <div
        role="toolbar"
        aria-label="Chapter text formatting"
        className="px-4 sm:px-6 py-2 bg-white dark:bg-neutral-900 border-b border-neutral-200/80 dark:border-neutral-800 flex flex-wrap items-center gap-1.5"
      >
        {/* History */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat('undo')}
            className={toolbarBtnClass(false)}
            title={t('editor.undo')}
            aria-label={t('editor.undo')}
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat('redo')}
            className={toolbarBtnClass(false)}
            title={t('editor.redo')}
            aria-label={t('editor.redo')}
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-0.5" aria-hidden="true" />

        {/* Font Family & Size */}
        <div className="flex items-center gap-1">
          <select
            value={normalizedFmt.fontFamily}
            onChange={(e) =>
              handleFormattingUpdate({ fontFamily: e.target.value as EditorFontFamily })
            }
            aria-label="Font family"
            className="h-7 px-2 text-[11px] font-medium bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-200 focus:outline-hidden"
          >
            <option value="serif">{t('editor.fontSerif')}</option>
            <option value="sans">{t('editor.fontSans')}</option>
            <option value="mono">{t('editor.fontMono')}</option>
          </select>

          <select
            value={normalizedFmt.fontSizePx}
            onChange={(e) =>
              handleFormattingUpdate({ fontSizePx: Number(e.target.value) })
            }
            aria-label="Font size"
            className="h-7 px-1.5 text-[11px] font-mono tabular-nums bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-200 focus:outline-hidden"
          >
            <option value={14}>14px</option>
            <option value={16}>16px</option>
            <option value={18}>18px</option>
            <option value={20}>20px</option>
          </select>
        </div>

        <span className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-0.5" aria-hidden="true" />

        {/* Text Emphasis (Bold, Italic, Underline, Strike, Clear) */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat('bold')}
            className={toolbarBtnClass(activeFormats.bold)}
            title={t('editor.bold')}
            aria-label={t('editor.bold')}
            aria-pressed={activeFormats.bold}
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat('italic')}
            className={toolbarBtnClass(activeFormats.italic)}
            title={t('editor.italic')}
            aria-label={t('editor.italic')}
            aria-pressed={activeFormats.italic}
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat('underline')}
            className={toolbarBtnClass(activeFormats.underline)}
            title={t('editor.underline')}
            aria-label={t('editor.underline')}
            aria-pressed={activeFormats.underline}
          >
            <Underline className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat('strikeThrough')}
            className={toolbarBtnClass(activeFormats.strike)}
            title={t('editor.strike')}
            aria-label={t('editor.strike')}
            aria-pressed={activeFormats.strike}
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat('removeFormat')}
            className={toolbarBtnClass(false)}
            title={t('editor.clearFormat')}
            aria-label={t('editor.clearFormat')}
          >
            <RemoveFormatting className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-0.5" aria-hidden="true" />

        {/* Paragraph Alignment (Left, Center, Right, Justify) */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleAlign('left')}
            className={toolbarBtnClass(activeFormats.align === 'left')}
            title={t('editor.alignLeft')}
            aria-label={t('editor.alignLeft')}
            aria-pressed={activeFormats.align === 'left'}
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleAlign('center')}
            className={toolbarBtnClass(activeFormats.align === 'center')}
            title={t('editor.alignCenter')}
            aria-label={t('editor.alignCenter')}
            aria-pressed={activeFormats.align === 'center'}
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleAlign('right')}
            className={toolbarBtnClass(activeFormats.align === 'right')}
            title={t('editor.alignRight')}
            aria-label={t('editor.alignRight')}
            aria-pressed={activeFormats.align === 'right'}
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleAlign('justify')}
            className={toolbarBtnClass(activeFormats.align === 'justify')}
            title={t('editor.alignJustify')}
            aria-label={t('editor.alignJustify')}
            aria-pressed={activeFormats.align === 'justify'}
          >
            <AlignJustify className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-0.5" aria-hidden="true" />

        {/* Lists, Quote & Block Indent */}
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat('insertUnorderedList')}
            className={toolbarBtnClass(activeFormats.unorderedList)}
            title={t('editor.bulletList')}
            aria-label={t('editor.bulletList')}
            aria-pressed={activeFormats.unorderedList}
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormat('insertOrderedList')}
            className={toolbarBtnClass(activeFormats.orderedList)}
            title={t('editor.numberedList')}
            aria-label={t('editor.numberedList')}
            aria-pressed={activeFormats.orderedList}
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleBlockquoteToggle}
            className={toolbarBtnClass(false)}
            title={t('editor.quote')}
            aria-label={t('editor.quote')}
          >
            <Quote className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleBlockIndentStep(-16)}
            className={toolbarBtnClass(false)}
            title={t('editor.decreaseIndent')}
            aria-label={t('editor.decreaseIndent')}
          >
            <IndentDecrease className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleBlockIndentStep(16)}
            className={toolbarBtnClass(false)}
            title={t('editor.increaseIndent')}
            aria-label={t('editor.increaseIndent')}
          >
            <IndentIncrease className="w-3.5 h-3.5" />
          </button>
        </div>

        <span className="h-4 w-px bg-neutral-200 dark:bg-neutral-700 mx-0.5" aria-hidden="true" />

        {/* Line Spacing, Paragraph Spacing & Automatic Enter Indent */}
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-neutral-500 dark:text-neutral-400">
          <label className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="hidden xl:inline">{t('editor.lineSpacing')}:</span>
            <select
              value={normalizedFmt.lineHeight}
              onChange={(e) =>
                handleFormattingUpdate({
                  lineHeight: Number(e.target.value) as LineSpacingPreset,
                })
              }
              title={t('editor.lineSpacing')}
              aria-label={t('editor.lineSpacing')}
              className="h-7 px-1.5 text-[11px] font-mono tabular-nums bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-200 focus:outline-hidden"
            >
              <option value={1.15}>1.15×</option>
              <option value={1.5}>1.5×</option>
              <option value={1.75}>1.75×</option>
              <option value={2.0}>2.0×</option>
            </select>
          </label>

          <label className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="hidden xl:inline">{t('editor.paraSpacing')}:</span>
            <select
              value={normalizedFmt.paragraphSpacing}
              onChange={(e) =>
                handleFormattingUpdate({
                  paragraphSpacing: e.target.value as ParagraphSpacingPreset,
                })
              }
              title={t('editor.paraSpacing')}
              aria-label={t('editor.paraSpacing')}
              className="h-7 px-1.5 text-[11px] font-medium bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-200 focus:outline-hidden"
            >
              <option value="compact">{t('editor.paraCompact')}</option>
              <option value="normal">{t('editor.paraNormal')}</option>
              <option value="relaxed">{t('editor.paraRelaxed')}</option>
            </select>
          </label>

          <label className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="hidden xl:inline">{t('editor.autoIndent')}:</span>
            <select
              value={normalizedFmt.firstLineIndentPx}
              onChange={(e) =>
                handleFormattingUpdate({
                  firstLineIndentPx: Number(e.target.value),
                })
              }
              title={t('editor.autoIndent')}
              aria-label={t('editor.autoIndent')}
              className="h-7 px-1.5 text-[11px] font-mono tabular-nums bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-md text-neutral-700 dark:text-neutral-200 focus:outline-hidden"
            >
              <option value={0}>{t('editor.indentOff')}</option>
              <option value={6}>{t('editor.indentAuto')}</option>
              <option value={12}>12px</option>
              <option value={24}>24px</option>
            </select>
          </label>
        </div>
      </div>

      {/* Ultra-Wide Rich Writing Surface */}
      <div className="relative w-full bg-white dark:bg-neutral-950/60">
        {isEmpty && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 right-0 px-6 py-5 sm:px-10 sm:py-7 text-neutral-400/80 whitespace-pre-line select-none"
            style={{
              fontFamily: getFontFamilyCss(normalizedFmt.fontFamily),
              fontSize: `${normalizedFmt.fontSizePx}px`,
              lineHeight: normalizedFmt.lineHeight,
              textAlign: normalizedFmt.textAlign,
            }}
          >
            {placeholder}
          </div>
        )}

        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={ariaLabel}
          spellCheck
          onInput={() => {
            emitEditorChange();
            refreshActiveFormats();
          }}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          onFocus={() => {
            isFocusedRef.current = true;
            refreshActiveFormats();
          }}
          onBlur={() => {
            isFocusedRef.current = false;
            emitEditorChange();
            onBlur();
          }}
          style={editorStyle}
          className={`rich-draft-content w-full block ${
            isTall ? 'min-h-[680px]' : 'min-h-[440px]'
          } px-6 py-5 sm:px-10 sm:py-7 text-neutral-900 dark:text-neutral-100 focus:outline-hidden`}
        />
      </div>
    </div>
  );
};
