import type { PropsWithChildren } from "react";
import { MobileStats } from "@/components/mobile-stats";
import { MobileHeader } from "@/components/mobile-header";
import { Sidebar } from "@/components/sidebar";

const MainLayout = ({ children }: PropsWithChildren) => {
  return (
    <>
      <MobileHeader />
            <MobileStats />
      <Sidebar className="hidden lg:flex" />
            <main className="h-full pt-[94px] lg:pl-[256px] lg:pt-0">
        <div className="mx-auto h-full max-w-[1056px] pt-6">{children}</div>
      </main>
    </>
  );
};

export default MainLayout;
