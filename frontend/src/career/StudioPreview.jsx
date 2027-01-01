import { useLayoutEffect, useRef, useState, useImperativeHandle, forwardRef, useMemo } from 'react';
import * as T from './upstream/components/resume';
import base from './upstream/components/resume/styles/_base.module.css';
import { collectKeepZones, computePageStarts } from './upstream/components/preview/page-breaks';
import { DEFAULT_TEMPLATE_SETTINGS, settingsToCssVars } from './upstream/lib/types/template-settings';
import { toTemplate } from './studioModel';
const templates = {
  'swiss-single': T.ResumeSingleColumn,
  'swiss-two-column': T.ResumeTwoColumn,
  modern: T.ResumeModern,
  'modern-two-column': T.ResumeModernTwoColumn,
  latex: T.ResumeLatex,
  clean: T.ResumeClean,
  vivid: T.ResumeVivid,
  'vivid-single': T.ResumeVividSingle,
  'modern-deedy': T.ResumeModernDeedy,
  deedy: T.ResumeDeedy,
};

const StudioPreview = forwardRef(function StudioPreview({ sections, style, letter, photo }, ref) {
  const holder = useRef(null),
    source = useRef(null);
  const [width, height] = style.paper === 'A4' ? [794, 1123] : [816, 1056];
  const margin = style.margin,
    bodyWidth = width - 2 * margin,
    bodyHeight = height - 2 * margin;
  const [layout, setLayout] = useState({ scale: 0.55, starts: [0] });
  const data = useMemo(() => toTemplate(sections), [sections]);
  const Template = templates[style.template] || templates['swiss-single'];
  const vars = settingsToCssVars({
    ...DEFAULT_TEMPLATE_SETTINGS,
    template: style.template,
    compactMode: style.compact,
    accentColor: style.accent,
    margins: { top: 0, left: 0, right: 0, bottom: 0 },
    fontSize: {
      ...DEFAULT_TEMPLATE_SETTINGS.fontSize,
      base: style.base,
      headerFont: style.heading || 'serif',
      bodyFont: style.font || 'sans-serif',
    },
    spacing: { section: style.gap, lineHeight: style.line, item: 2 },
  });
  const page = (
    <div
      className={base['resume-body'] + ' rm-paper'}
      data-photo-side={style.side || 'right'}
      style={{ ...vars, width: bodyWidth }}
    >
      {letter != null ? (
        <div className="rm-letter">{letter}</div>
      ) : (
        <Template
          fallbackLabels={{ name: ' ' }}
          data={data}
          showContactIcons={style.icons}
          photo={/^data:image\/(?:png|jpeg);base64,/.test(photo) ? photo : null}
        />
      )}
    </div>
  );
  useLayoutEffect(() => {
    const node = source.current;
    const measure = () => {
      const starts = computePageStarts(node.scrollHeight, bodyHeight, collectKeepZones(node));
      const scale = Math.min(1, holder.current.clientWidth / width);
      setLayout((prev) =>
        prev.scale === scale && prev.starts.join() === starts.join() ? prev : { scale, starts },
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(holder.current);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, [width, bodyHeight, sections, letter, style, photo]);
  useImperativeHandle(ref, () => ({
    async pdf() {
      await document.fonts.ready;
      const { renderPdf } = await import('./studioPdf');
      return renderPdf(source.current, { width, height, margin, starts: layout.starts });
    },
    print() {
      // Isolate the printable pages without copying any portal markup or external assets.
      const frame = document.createElement('iframe');
      frame.style.cssText =
        'position:fixed;left:-20000px;top:0;width:' + width + 'px;height:' + height + 'px;border:0';
      document.body.appendChild(frame);
      const doc = frame.contentDocument;
      for (const sheet of document.querySelectorAll('link[rel="stylesheet"],style'))
        doc.head.appendChild(sheet.cloneNode(true));
      const css = doc.createElement('style');
      css.textContent =
        '@page{size:' +
        width +
        'px ' +
        height +
        'px;margin:0} html,body{background:white!important;margin:0!important;padding:0!important;overflow:visible!important;height:auto!important} .rm-print{overflow:hidden;break-after:page} .rm-print:last-child{break-after:auto}';
      doc.head.appendChild(css);
      for (const el of holder.current.querySelectorAll('.rm-print')) {
        const copy = el.cloneNode(true);
        copy.style.transform = 'none';
        doc.body.appendChild(copy);
      }
      frame.contentWindow.onafterprint = () => frame.remove();
      frame.contentWindow.focus();
      frame.contentWindow.print();
      setTimeout(() => frame.remove(), 120000);
    },
  }));
  return (
    <div className="rm-preview">
      <div className="between">
        <strong>Live preview</strong>
        <span>
          {style.paper} · {layout.starts.length} {layout.starts.length === 1 ? 'page' : 'pages'}
        </span>
      </div>
      <div className="rm-measure" ref={source} style={{ width: bodyWidth }} aria-hidden="true" inert>
        {page}
      </div>
      <div ref={holder} className="rm-sheets">
        {layout.starts.map((start, i) => (
          <div
            key={i}
            style={{ width: width * layout.scale, height: height * layout.scale, margin: '0 auto 16px' }}
          >
            <div
              className="rm-print"
              style={{
                width,
                height,
                padding: margin,
                transform: 'scale(' + layout.scale + ')',
                transformOrigin: 'top left',
              }}
            >
              <div
                style={{ height: (layout.starts[i + 1] ?? start + bodyHeight) - start, overflow: 'hidden' }}
              >
                <div style={{ transform: 'translateY(-' + start + 'px)' }}>{page}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});
export default StudioPreview;
