import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiErrorMessage, toastApiError } from "@/lib/apiErrorToast";
import { strings } from "@/strings";

/** The filter sidebar's "Save as session" button and the dialog that names
 *  the session. A blank name saves nothing. The dialog stays, with the name
 *  typed, until the save succeeds. */
export function SaveSessionDialog({
  onSave,
}: {
  onSave: (name: string) => Promise<void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The dialog can go while a save is out, as in a switch to the simple view.
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  const handleSave = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(name.trim());
      setName("");
      setOpen(false);
    } catch (err) {
      if (gone.current) {
        toastApiError(err);
        return;
      }
      setError(apiErrorMessage(err));
      // The user may have closed it meanwhile, and must still hear.
      setOpen(true);
    } finally {
      setSaving(false);
    }
  };

  const handleOpenChange = (next: boolean) => {
    if (next) setError(null);
    setOpen(next);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline">
          {strings.library.filters.saveAsSession}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{strings.library.filters.saveAsSession}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="session-name">
            {strings.library.filters.sessionNameLabel}
          </Label>
          <Input
            id="session-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          {error && (
            <p role="alert" className="break-words text-sm">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {strings.common.cancel}
          </Button>
          <Button
            onClick={handleSave}
            aria-disabled={saving || undefined}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
          >
            {strings.common.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
