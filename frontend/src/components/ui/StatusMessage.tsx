import { AlertCircle, Inbox } from "lucide-react";

export function StatusMessage({
  type = "empty",
  title,
  description,
  action,
}: {
  type?: "error" | "empty";
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="border border-[#26313B] bg-[#141A20] p-8 text-center">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center border border-[#26313B] bg-[#1B232B]">
        {type === "error" ? (
          <AlertCircle className="h-5 w-5 text-[#EF4444]" />
        ) : (
          <Inbox className="h-5 w-5 text-[#94A3B8]" />
        )}
      </div>
      <h3 className="text-base font-medium text-[#E8EDF2]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#94A3B8]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
