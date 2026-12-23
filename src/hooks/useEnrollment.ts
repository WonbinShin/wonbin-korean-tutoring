import { useEffect, useState } from "react";
import { ENROLLMENT } from "@/data/groupEnrollment";

export type EnrollmentStatus = "checking" | "open" | "closed";

let request: Promise<EnrollmentStatus> | null = null;

const expired = () => Date.now() >= new Date(ENROLLMENT.endsAt).getTime();

// Asks the server whether the Google Form still accepts responses. If the check
// itself fails, sign-up stays visible: Google shows its own notice on a closed form.
function checkForm(): Promise<EnrollmentStatus> {
  if (!request) {
    request = fetch(`/api/group-form?id=${ENROLLMENT.id}`, { signal: AbortSignal.timeout(6000) })
      .then((r) => r.json())
      .then((d): EnrollmentStatus => (d.open === false ? "closed" : "open"))
      .catch((): EnrollmentStatus => "open");
  }
  return request;
}

export function useEnrollment(): EnrollmentStatus {
  const [status, setStatus] = useState<EnrollmentStatus>(() => (expired() ? "closed" : "checking"));

  useEffect(() => {
    if (expired()) return;
    let active = true;
    checkForm().then((s) => active && setStatus(s));
    return () => {
      active = false;
    };
  }, []);

  return status;
}
