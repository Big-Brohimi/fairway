import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const styles = cva(
  "inline-flex touch-manipulation items-center justify-center gap-2 rounded-full font-sans font-medium transition-transform duration-150 ease-out select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass disabled:pointer-events-none disabled:opacity-40",
  {
    variants: {
      variant: {
        brass: "bg-brass text-brass-ink",
        surface: "bg-surface text-fg shadow-card",
        quiet: "bg-transparent text-muted",
      },
      size: {
        md: "h-11 px-4 text-sm",
        lg: "h-12 px-5 text-base",
      },
      still: {
        true: "",
        false: "active:scale-[0.96]",
      },
    },
    defaultVariants: { variant: "brass", size: "md", still: false },
  },
);

type Props = ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof styles>;

export function Button({
  className,
  variant,
  size,
  still,
  type = "button",
  ...props
}: Props) {
  return (
    <button type={type} className={cn(styles({ variant, size, still }), className)} {...props} />
  );
}
