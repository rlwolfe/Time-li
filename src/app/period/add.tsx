import { useRouter, useLocalSearchParams } from "expo-router";

import { tryParseCalendarDate } from "../../engine/calendarDate.ts";
import { PeriodForm } from "../../ui/components/PeriodForm.tsx";

export default function AddPeriodScreen() {
  const router = useRouter();
  const { start } = useLocalSearchParams<{ start?: string }>();
  const initialStartDate = typeof start === "string" ? tryParseCalendarDate(start) ?? undefined : undefined;

  return <PeriodForm initialStartDate={initialStartDate} onDone={() => router.back()} />;
}
