// app/exam/dm/[mockId]/page.tsx
// Full-screen Decision Making exam runner (outside the app shell — no sidebar).
import { DmExam } from "@/components/dm/dm-exam";

export default async function DmExamPage({
  params,
}: {
  params: Promise<{ mockId: string }>;
}) {
  const { mockId } = await params;
  return <DmExam mockId={mockId} />;
}
