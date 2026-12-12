import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children: ReactNode;
};

export function Sheet({ open, onOpenChange, title, description, children }: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-30 bg-bg/80" />
        <Dialog.Content className="fixed inset-x-0 top-16 bottom-0 z-30 overflow-y-auto rounded-t-3xl border border-line bg-surface px-4 pt-4 pb-10 lg:inset-x-auto lg:left-1/2 lg:w-full lg:max-w-lg lg:-translate-x-1/2">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Dialog.Title className="font-display text-3xl leading-none">{title}</Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-muted">
                {description}
              </Dialog.Description>
            </div>
            <Dialog.Close
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted"
              aria-label="Close"
            >
              <X className="size-5" />
            </Dialog.Close>
          </div>
          <div className="mt-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
