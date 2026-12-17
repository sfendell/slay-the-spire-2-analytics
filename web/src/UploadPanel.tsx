import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type InputHTMLAttributes,
} from "react";

type UploadPanelProps = {
  steamIdInput: string;
  onSteamIdChange: (value: string) => void;
  onFiles: (files: FileList | File[]) => Promise<void>;
  busy: boolean;
  message: string | null;
};

export function UploadPanel({
  steamIdInput,
  onSteamIdChange,
  onFiles,
  busy,
  message,
}: UploadPanelProps) {
  const [open, setOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const handleDrop = useCallback(
    async (e: DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (e.dataTransfer.files.length) {
        await onFiles(e.dataTransfer.files);
      }
    },
    [onFiles],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="import-toolbar">
      <button type="button" onClick={() => setOpen(true)}>
        Import run history
      </button>
      {message && <span className="upload-msg inline">{message}</span>}

      {open && (
        <div
          className="modal-overlay"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            ref={dialogRef}
            className="modal panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-dialog-title"
          >
            <div className="modal-head">
              <h2 id="import-dialog-title">Import run history</h2>
              <button
                type="button"
                className="ghost modal-close"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <p className="hint">
              Finished runs are saved as <code>.run</code> JSON files. They are{" "}
              <strong>not</strong> in your Steam game install folder (
              <code>SteamApps/common/…</code>). Parsing stays in your browser —
              nothing is uploaded to a server.
            </p>

            <div className="path-list">
              <p className="path-list-title">
                Run history folder (change profile slot if needed)
              </p>
              <ul>
                <li>
                  <strong>Windows</strong> — Win+R → <code>%appdata%</code> →{" "}
                  <code>
                    SlayTheSpire2\steam\&lt;Steam ID&gt;\profile1\saves\history
                  </code>
                </li>
                <li>
                  <strong>macOS</strong> —{" "}
                  <code>
                    ~/Library/Application
                    Support/SlayTheSpire2/steam/&lt;Steam ID&gt;/profile1/saves/history
                  </code>
                </li>
                <li>
                  <strong>Linux / Steam Deck</strong> —{" "}
                  <code>
                    ~/.local/share/SlayTheSpire2/steam/&lt;Steam
                    ID&gt;/profile1/saves/history
                  </code>
                </li>
              </ul>
              <p className="hint path-note">
                <code>&lt;Steam ID&gt;</code> is the long numeric folder under{" "}
                <code>steam/</code>. Use <code>profile2</code> /{" "}
                <code>profile3</code> for other slots. Skip{" "}
                <code>*.run.backup</code> and <code>*.corrupt</code> files.
              </p>
            </div>

            <label className="field">
              <span>Your Steam ID (optional, multiplayer)</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="76561198…"
                value={steamIdInput}
                onChange={(e) => onSteamIdChange(e.target.value)}
              />
            </label>

            <div
              className={`dropzone ${dragOver ? "drag-over" : ""}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => void handleDrop(e)}
            >
              <p>{busy ? "Parsing runs…" : "Drop .run files or a zip here"}</p>
              <div className="drop-actions">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Choose files
                </button>
                <button
                  type="button"
                  className="ghost"
                  disabled={busy}
                  onClick={() => folderInputRef.current?.click()}
                >
                  Choose folder
                </button>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".run,.zip,application/zip"
              multiple
              hidden
              onChange={(e) => {
                if (e.target.files?.length) void onFiles(e.target.files);
                e.target.value = "";
              }}
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              hidden
              {...({ webkitdirectory: "" } as InputHTMLAttributes<HTMLInputElement>)}
              onChange={(e) => {
                if (e.target.files?.length) void onFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}