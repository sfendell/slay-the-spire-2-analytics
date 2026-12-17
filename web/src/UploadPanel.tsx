import {
  useCallback,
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
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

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

  return (
    <section className="upload panel">
      <h2>Import run history</h2>
      <p className="hint">
        Finished runs are saved as <code>.run</code> JSON files. They are{" "}
        <strong>not</strong> in your Steam game install folder (
        <code>SteamApps/common/…</code>) — look in the per-platform user-data
        paths below. Pick multiple <code>.run</code> files, the{" "}
        <code>history</code> folder, or a <code>.zip</code> of that folder.
        Parsing happens in your browser — nothing is sent to a server.
      </p>

      <div className="path-list">
        <p className="path-list-title">Run history folder (replace profile slot if needed)</p>
        <ul>
          <li>
            <strong>Windows</strong> — press Win+R, type <code>%appdata%</code>
            , Enter, then open{" "}
            <code>
              SlayTheSpire2\steam\&lt;your Steam ID&gt;\profile1\saves\history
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
              ~/.local/share/SlayTheSpire2/steam/&lt;Steam ID&gt;/profile1/saves/history
            </code>
          </li>
        </ul>
        <p className="hint path-note">
          <code>&lt;Steam ID&gt;</code> is a long number folder under{" "}
          <code>steam\</code> (not the short id in{" "}
          <code>Steam\userdata\</code>). Use <code>profile2</code> or{" "}
          <code>profile3</code> for other save slots. Ignore{" "}
          <code>*.run.backup</code> files.
        </p>
      </div>

      <label className="field">
        <span>Your Steam ID (optional, for multiplayer)</span>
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
        <p>{busy ? "Parsing runs…" : "Drop run files or a zip here"}</p>
        <div className="drop-actions">
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
          >
            Choose .run / .zip files
          </button>
          <button
            type="button"
            className="ghost"
            disabled={busy}
            onClick={() => folderInputRef.current?.click()}
          >
            Choose history folder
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

      {message && <p className="upload-msg">{message}</p>}
    </section>
  );
}