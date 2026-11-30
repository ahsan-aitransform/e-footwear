import { isValidElement, type ReactNode } from "react";
import { ErrorToast } from "./ErrorToast";
import { toneNoticeClassNames, ToneNames, type ToneName } from "@/lib/design/semanticTones";
import { cn } from "@/lib/utils";

const iconCharacterByTone: Partial<Record<ToneName, string>> = {
  warning: "!",
  success: "✓",
  info: "i",
};

function textOfNode(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOfNode).filter(Boolean).join(node.some((child) => isValidElement(child)) ? "\n" : "");
  return isValidElement<{ children?: ReactNode }>(node) ? textOfNode(node.props.children) : "";
}

// A message of a screen or form. An error (the danger tone, which is the default) is shown as a toast. The other tones are a box inside the
// screen: a warning is announced to screen readers at once (role="alert"), the others politely (role="status").
export function InlineNotice({
  tone = ToneNames.danger,
  children,
  className,
}: {
  tone?: ToneName;
  children: ReactNode;
  className?: string;
}) {
  if (tone === ToneNames.danger) return <ErrorToast message={textOfNode(children)} />;
  const isUrgent = tone === ToneNames.warning;
  return (
    <p
      role={isUrgent ? "alert" : "status"}
      className={cn("flex gap-2 rounded-lg border px-3.5 py-2.5 text-sm", toneNoticeClassNames[tone], className)}
    >
      <span aria-hidden="true" className="mt-0.5 font-bold">
        {iconCharacterByTone[tone] ?? "•"}
      </span>
      <span>{children}</span>
    </p>
  );
}

// The two notices a form usually needs: an error and a success message. Renders nothing when both are empty.
export function FormResultNotice({ errorMessage, successMessage }: { errorMessage?: string; successMessage?: string }) {
  if (errorMessage) return <InlineNotice tone={ToneNames.danger}>{errorMessage}</InlineNotice>;
  if (successMessage) return <InlineNotice tone={ToneNames.success}>{successMessage}</InlineNotice>;
  return null;
}
