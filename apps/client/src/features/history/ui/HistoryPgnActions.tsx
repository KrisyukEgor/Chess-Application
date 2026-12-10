import { type RefObject, useState } from 'react';

import { exportAllPgn, type HistoryListParams } from '@/entities/history';
import { useImportPgn } from '@/features/history/model/use-history';
import { ru } from '@/shared/i18n';

import styles from './HistoryList.module.css';

function download(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

type ExportProps = {
  params: HistoryListParams;
  onError: (message: string) => void;
};

export function PgnExportButton({ params, onError }: ExportProps) {
  return (
    <button
      className="button button--ghost button--small"
      type="button"
      onClick={() =>
        exportAllPgn(params)
          .then((text) => download(text, 'games.pgn'))
          .catch(() => onError(ru.common.unknownError))
      }
    >
      {ru.history.exportAll}
    </button>
  );
}

type ImportProps = {
  importRef: RefObject<HTMLDetailsElement | null>;
};

export function HistoryImport({ importRef }: ImportProps) {
  const [pgn, setPgn] = useState('');
  const importing = useImportPgn();

  return (
    <details className={styles.journalImport} ref={importRef}>
      <summary className={styles.journalImportToggle}>{ru.history.importTitle}</summary>
      <div className={styles.journalImportBody}>
        <textarea
          className={['field__input', styles.journalImportText].filter(Boolean).join(" ")}
          value={pgn}
          onChange={(event) => setPgn(event.target.value)}
          placeholder={ru.history.importHint}
          rows={4}
        />
        <input
          className="field__input"
          type="file"
          accept=".pgn,.txt,text/plain"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void file.text().then(setPgn);
          }}
        />
        <button
          className="button button--small"
          type="button"
          disabled={importing.isPending || !pgn.trim()}
          onClick={() => importing.mutate(pgn.trim(), { onSuccess: () => setPgn('') })}
        >
          {ru.history.import}
        </button>
        {importing.data && (
          <p className="alert alert--success" role="status">
            {ru.history.importedCount}: {importing.data.imported}
            {importing.data.errors.length > 0 &&
              ` · ${importing.data.errors.map((issue) => `${issue.game}${issue.move ? `:${issue.move}` : ''}`).join(', ')}`}
          </p>
        )}
        {importing.error && <p className="alert alert--error" role="alert">{ru.common.unknownError}</p>}
      </div>
    </details>
  );
}
