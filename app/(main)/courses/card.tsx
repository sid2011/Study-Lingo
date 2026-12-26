import { Check } from "lucide-react";
import Image from "next/image";

import { cn } from "@/lib/utils";

type CardProps = {
  title: string;
  id: number;
  imageSrc: string;
  onClick: (id: number) => void;
  disabled?: boolean;
  isActive?: boolean;
  classLabel?: string;
  badgeClassName?: string;
  accentClassName?: string;
};

export const Card = ({
  title,
  id,
  imageSrc,
  onClick,
  disabled,
  isActive,
  classLabel,
  badgeClassName,
  accentClassName,
}: CardProps) => {
  return (
    <div
      onClick={() => onClick(id)}
      className={cn(
        "flex h-full min-h-[217px] min-w-0 cursor-pointer flex-col items-center justify-between rounded-xl border-2 border-b-[4px] bg-white p-3 pb-6 hover:bg-black/5 active:border-b-2 sm:min-w-[200px]",
        accentClassName,
        isActive && "border-green-500",
        disabled && "pointer-events-none opacity-50"
      )}
    >
      <div className="flex min-h-[24px] w-full items-center justify-between gap-2">
        {classLabel ? (
          <span
            className={cn(
              "rounded-md border px-2 py-0.5 text-xs font-bold",
              badgeClassName ?? "border-neutral-200 bg-neutral-100 text-neutral-700"
            )}
          >
            {classLabel}
          </span>
        ) : (
          <span />
        )}

        {isActive && (
          <div className="flex items-center justify-center rounded-md bg-green-600 p-1.5">
            <Check className="h-4 w-4 stroke-[4] text-white" />
          </div>
        )}
      </div>

      <Image
        src={imageSrc}
        alt={title}
        height={70}
        width={93.33}
        className="rounded-lg border object-cover drop-shadow-md"
      />

      <p className="mt-3 text-center font-bold text-neutral-700">{title}</p>
    </div>
  );
};
