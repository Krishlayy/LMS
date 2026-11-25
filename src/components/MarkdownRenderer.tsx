import React from 'react';
import { AlertCircle, AlertTriangle, Info, CheckCircle2 } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content }) => {
  const IMG_RE = /^!\[([^\]]*)\]\(([^)]+)\)$/;

  const renderImage = (alt: string, src: string, key: string | number) => (
    <img
      key={key}
      src={src}
      alt={alt}
      loading="lazy"
      className="my-5 mx-auto max-w-full h-auto rounded-lg border border-slate-200"
    />
  );

  // One table cell: lines separated by <br>, with optional images.
  const renderCell = (cell: string) =>
    cell.split('<br>').map((part, k) => {
      const im = part.trim().match(IMG_RE);
      return im ? renderImage(im[1], im[2], k) : <div key={k}>{renderInlineFormatting(part)}</div>;
    });

  // Parse lines and render blocks
  const renderContent = () => {
    const lines = content.split('\n');
    const elements: React.ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      const imgMatch = line.trim().match(IMG_RE);
      if (imgMatch) {
        elements.push(renderImage(imgMatch[1], imgMatch[2], `img-${i}`));
        i++;
        continue;
      }

      // Code blocks (```)
      if (line.trim().startsWith('```')) {
        const lang = line.trim().replace('```', '');
        const codeLines: string[] = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          codeLines.push(lines[i]);
          i++;
        }
        elements.push(
          <div key={`code-${i}`} className="my-4 rounded-lg bg-slate-50 border border-slate-200 overflow-hidden">
            {lang && (
              <div className="bg-slate-100 px-3 py-1 text-xs font-mono text-slate-500 border-b border-slate-200">
                {lang}
              </div>
            )}
            <pre className="p-4 text-sm font-mono text-slate-800 overflow-x-auto leading-relaxed">
              {codeLines.join('\n')}
            </pre>
          </div>
        );
        i++;
        continue;
      }

      // Markdown Tables (| ... |)
      if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
        const tableLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
          tableLines.push(lines[i].trim());
          i++;
        }
        if (tableLines.length >= 2) {
          const headerCells = tableLines[0]
            .split(/(?<!\\)\|/)
            .slice(1, -1)
            .map(c => c.trim().replace(/\\\|/g, '|'));
          // Skip divider row (row index 1)
          const bodyRows = tableLines.slice(2).map(r =>
            r
              .split(/(?<!\\)\|/)
              .slice(1, -1)
              .map(c => c.trim().replace(/\\\|/g, '|'))
          );

          elements.push(
            <div key={`table-${i}`} className="my-5 overflow-x-auto rounded-lg border border-slate-200">
              <table className="markdown-table !my-0">
                <thead>
                  <tr>
                    {headerCells.map((cell, cIdx) => (
                      <th key={cIdx} className="font-semibold text-slate-900">
                        {renderCell(cell)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {bodyRows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-slate-50">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="text-slate-800">
                          {renderCell(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        continue;
      }

      // Blockquotes and Alerts (> [!IMPORTANT], > [!WARNING], etc.)
      if (line.trim().startsWith('>')) {
        const quoteLines: string[] = [];
        let alertType: 'IMPORTANT' | 'WARNING' | 'CAUTION' | 'TIP' | 'NOTE' | null = null;

        while (i < lines.length && lines[i].trim().startsWith('>')) {
          let qText = lines[i].replace(/^>\s?/, '');
          if (qText.startsWith('[!NOTE]')) {
            alertType = 'NOTE';
            qText = qText.replace('[!NOTE]', '').trim();
          } else if (qText.startsWith('[!IMPORTANT]')) {
            alertType = 'IMPORTANT';
            qText = qText.replace('[!IMPORTANT]', '').trim();
          } else if (qText.startsWith('[!WARNING]')) {
            alertType = 'WARNING';
            qText = qText.replace('[!WARNING]', '').trim();
          } else if (qText.startsWith('[!CAUTION]')) {
            alertType = 'CAUTION';
            qText = qText.replace('[!CAUTION]', '').trim();
          } else if (qText.startsWith('[!TIP]')) {
            alertType = 'TIP';
            qText = qText.replace('[!TIP]', '').trim();
          }
          if (qText) {
            quoteLines.push(qText);
          }
          i++;
        }

        if (alertType) {
          const config = {
            IMPORTANT: {
              border: 'border-blue-600',
              bg: 'bg-blue-50',
              text: 'text-blue-900',
              title: 'Important',
              icon: <Info className="w-5 h-5 text-blue-700 shrink-0" />
            },
            WARNING: {
              border: 'border-amber-500',
              bg: 'bg-amber-50',
              text: 'text-amber-900',
              title: 'Warning',
              icon: <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0" />
            },
            CAUTION: {
              border: 'border-red-500',
              bg: 'bg-red-50',
              text: 'text-red-900',
              title: 'Not allowed',
              icon: <AlertCircle className="w-5 h-5 text-red-700 shrink-0" />
            },
            NOTE: {
              border: 'border-slate-400',
              bg: 'bg-slate-50',
              text: 'text-slate-900',
              title: '',
              icon: <Info className="w-5 h-5 text-slate-500 shrink-0" />
            },
            TIP: {
              border: 'border-emerald-600',
              bg: 'bg-emerald-50',
              text: 'text-emerald-900',
              title: 'Tip',
              icon: <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            }
          }[alertType];

          elements.push(
            <div
              key={`alert-${i}`}
              className={`my-4 p-4 rounded-lg border-l-4 ${config.border} ${config.bg}`}
            >
              <div className="flex items-center gap-2 mb-2 font-semibold text-sm text-slate-900">
                {config.icon}
                <span>{alertType === 'NOTE' ? renderInlineFormatting(quoteLines[0] || '') : config.title}</span>
              </div>
              <div className="text-[15px] text-slate-800 leading-relaxed space-y-1">
                {(alertType === 'NOTE' ? quoteLines.slice(1) : quoteLines).map((ql, qIdx) => {
                  const im = ql.trim().match(IMG_RE);
                  return im ? renderImage(im[1], im[2], qIdx) : <p key={qIdx}>{renderInlineFormatting(ql)}</p>;
                })}
              </div>
            </div>
          );
        } else {
          // Standard blockquote
          elements.push(
            <blockquote
              key={`quote-${i}`}
              className="my-3 pl-4 border-l-4 border-slate-300 bg-slate-50 py-2 pr-3 text-slate-700 italic rounded-r"
            >
              {quoteLines.map((ql, qIdx) => (
                <p key={qIdx}>{renderInlineFormatting(ql)}</p>
              ))}
            </blockquote>
          );
        }
        continue;
      }

      // Headings
      if (line.startsWith('# ')) {
        elements.push(
          <h1 key={`h1-${i}`} className="text-2xl md:text-3xl font-bold text-slate-900 mb-4">
            {renderInlineFormatting(line.replace('# ', ''))}
          </h1>
        );
        i++;
        continue;
      }

      if (line.startsWith('## ')) {
        elements.push(
          <h2 key={`h2-${i}`} className="text-2xl font-bold text-slate-900 mt-2 mb-4 pb-2 border-b border-slate-200">
            {renderInlineFormatting(line.replace('## ', ''))}
          </h2>
        );
        i++;
        continue;
      }

      if (line.startsWith('### ')) {
        elements.push(
          <h3 key={`h3-${i}`} className="text-xl font-semibold text-slate-900 mt-8 mb-3 first:mt-0">
            {renderInlineFormatting(line.replace('### ', ''))}
          </h3>
        );
        i++;
        continue;
      }

      if (line.startsWith('#### ')) {
        elements.push(
          <h4 key={`h4-${i}`} className="text-base font-semibold text-slate-900 mt-5 mb-2">
            {renderInlineFormatting(line.replace('#### ', ''))}
          </h4>
        );
        i++;
        continue;
      }

      // Bullet lists
      if (line.trim().startsWith('- ') || line.trim().startsWith('* ') || line.trim().startsWith('• ')) {
        const listItems: string[] = [];
        while (
          i < lines.length &&
          (lines[i].trim().startsWith('- ') ||
            lines[i].trim().startsWith('* ') ||
            lines[i].trim().startsWith('• '))
        ) {
          listItems.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
          i++;
        }
        elements.push(
          <ul key={`ul-${i}`} className="my-3 space-y-1.5 pl-5 list-disc list-outside text-slate-800 text-[15px] md:text-base leading-7 marker:text-slate-400">
            {listItems.map((item, lIdx) => (
              <li key={lIdx}>{renderInlineFormatting(item)}</li>
            ))}
          </ul>
        );
        continue;
      }

      // Numbered lists
      if (/^\d+\.\s/.test(line.trim())) {
        const startNum = parseInt(line.trim(), 10);
        const listItems: string[] = [];
        while (i < lines.length && /^\d+\.\s/.test(lines[i].trim())) {
          listItems.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
          i++;
        }
        elements.push(
          <ol key={`ol-${i}`} start={startNum} className="my-3 space-y-1.5 pl-5 list-decimal list-outside text-slate-800 text-[15px] md:text-base leading-7 marker:text-slate-500">
            {listItems.map((item, lIdx) => (
              <li key={lIdx}>{renderInlineFormatting(item)}</li>
            ))}
          </ol>
        );
        continue;
      }

      // Checklists ([ ] or [x])
      if (line.trim().startsWith('- [ ]') || line.trim().startsWith('- [x]')) {
        const isChecked = line.trim().startsWith('- [x]');
        const text = line.trim().replace(/^-\s\[[ x]\]\s+/, '');
        elements.push(
          <div key={`chk-${i}`} className="flex items-start gap-2.5 my-1.5 text-[15px] text-slate-800">
            <span className={`inline-flex items-center justify-center w-4 h-4 rounded border ${isChecked ? 'bg-blue-700 border-blue-700 text-white' : 'border-slate-400 bg-white'} text-xs font-bold shrink-0 mt-0.5`}>
              {isChecked ? '✓' : ''}
            </span>
            <span>{renderInlineFormatting(text)}</span>
          </div>
        );
        i++;
        continue;
      }

      // Horizontal dividers (---)
      if (line.trim() === '---' || line.trim() === '***') {
        elements.push(<hr key={`hr-${i}`} className="my-6 border-slate-200" />);
        i++;
        continue;
      }

      // Plain paragraphs
      if (line.trim().length > 0) {
        elements.push(
          <p key={`p-${i}`} className="my-3 text-[15px] md:text-base text-slate-800 leading-7">
            {renderInlineFormatting(line)}
          </p>
        );
      }

      i++;
    }

    return elements;
  };

  // Helper for bold (**...**), italics (*...*), inline code (`...`), color chips
  const renderInlineFormatting = (text: string): React.ReactNode => {
    // Replace markdown tags with spans
    // Splitting by bold **
    const parts = text.split(/(\*\*.*?\*\*|`.*?`|\*.*?\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        return <strong key={idx} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong>;
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <code key={idx} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 font-mono text-sm border border-slate-200">
            {part.slice(1, -1)}
          </code>
        );
      }
      if (part.startsWith('*') && part.endsWith('*')) {
        return <em key={idx} className="italic">{part.slice(1, -1)}</em>;
      }
      return part;
    });
  };

  return <div className="markdown-body space-y-1">{renderContent()}</div>;
};
