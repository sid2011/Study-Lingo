import { ArrowLeft } from "lucide-react";
import Link from "next/link";

import { PushNotificationToggle } from "@/components/push-notification-toggle";
import { Button } from "@/components/ui/button";

type HeaderProps = {
  title: string;
  subtitle?: string;
};

export const Header = ({ title, subtitle }: HeaderProps) => {
  return (
    <div className="sticky top-0 mb-5 flex items-center justify-between border-b-2 bg-white pb-3 text-neutral-400 lg:z-50 lg:mt-[-28px] lg:pt-[28px]">
      <Link href="/courses" prefetch>
        <Button size="sm" variant="ghost">
          <ArrowLeft className="h-5 w-5 stroke-2 text-neutral-400" />
        </Button>
      </Link>

      <div className="flex flex-col items-center">
        <h1 className="text-lg font-bold text-neutral-700">{title}</h1>
        {subtitle && (
          <p className="text-xs font-semibold text-neutral-500">{subtitle}</p>
        )}
      </div>
      <div className="flex w-[44px] justify-end">
        <PushNotificationToggle variant="icon" className="lg:hidden" />
      </div>
    </div>
  );
};
