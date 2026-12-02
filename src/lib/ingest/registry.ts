import { dataqAdapter } from "./dataq";
import { qnetAdapter } from "./qnet";
import type { ScheduleAdapter } from "./types";

// Every source the daily job reads. Adding a source means adding an adapter here and its
// host to OFFICIAL_HOSTS; certifications without an adapter are registered by an admin.
export const ADAPTERS: ScheduleAdapter[] = [qnetAdapter, dataqAdapter];
