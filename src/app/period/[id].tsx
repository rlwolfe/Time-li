import { useLocalSearchParams, useRouter } from "expo-router";

import { PeriodForm } from "../../ui/components/PeriodForm.tsx";

export default function EditPeriodScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  return <PeriodForm periodId={id} onDone={() => router.back()} />;
}
