import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import { InstallPrompt } from "@/components/install-prompt";
import { getUserProgress } from "@/db/queries";

import { ScienceLearn } from "./science-learn";

const LearnPage = async () => {
  await auth.protect();
  const progress = await getUserProgress();

  if (!progress?.activeSubjectId) redirect("/courses");

  return (
    <>
      <ScienceLearn />
      <InstallPrompt />
    </>
  );
};

export default LearnPage;
