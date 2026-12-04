import { useEffect, useMemo, useState } from "react";
import { Eye, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type PendingEvidenceFile = { file: File; id: string };

/** Lista de anexos pendentes com preview antes do envio. */
export function EvidencePendingList({
  files,
  onRemove,
}: {
  files: PendingEvidenceFile[];
  onRemove: (id: string) => void;
}) {
  const [previewId, setPreviewId] = useState<string | null>(null);
  const preview = useMemo(
    () => files.find((f) => f.id === previewId) ?? null,
    [files, previewId],
  );
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!preview) {
      setObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(preview.file);
    setObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [preview]);

  if (files.length === 0) return null;

  const mime = preview?.file.type ?? "";
  const isImage = mime.startsWith("image/");
  const isAudio = mime.startsWith("audio/");
  const isVideo = mime.startsWith("video/");
  const isPdf = mime === "application/pdf" || preview?.file.name.toLowerCase().endsWith(".pdf");

  return (
    <>
      <ul className="space-y-1 text-xs">
        {files.map((f) => (
          <li
            key={f.id}
            className="flex items-center justify-between gap-2 rounded border px-2 py-1"
          >
            <span className="truncate min-w-0">
              {f.file.name} ({Math.round(f.file.size / 1024)} KB)
            </span>
            <span className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                className="text-primary hover:text-primary/80"
                title="Ver antes de enviar"
                onClick={() => setPreviewId(f.id)}
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                onClick={() => onRemove(f.id)}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          </li>
        ))}
      </ul>

      <Dialog open={Boolean(preview)} onOpenChange={(o) => !o && setPreviewId(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="truncate">{preview?.file.name ?? "Preview"}</DialogTitle>
          </DialogHeader>
          {objectUrl && preview && (
            <div className="space-y-3">
              {isImage && (
                <img
                  src={objectUrl}
                  alt={preview.file.name}
                  className="max-h-[60vh] w-full rounded-md object-contain bg-muted"
                />
              )}
              {isAudio && <audio src={objectUrl} controls className="w-full" />}
              {isVideo && (
                <video src={objectUrl} controls className="max-h-[60vh] w-full rounded-md" />
              )}
              {isPdf && (
                <iframe
                  title={preview.file.name}
                  src={objectUrl}
                  className="h-[60vh] w-full rounded-md border"
                />
              )}
              {!isImage && !isAudio && !isVideo && !isPdf && (
                <p className="text-sm text-muted-foreground">
                  Preview não disponível para este tipo. O arquivo será enviado assim mesmo.
                </p>
              )}
              <Button type="button" variant="outline" onClick={() => setPreviewId(null)}>
                Fechar
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
