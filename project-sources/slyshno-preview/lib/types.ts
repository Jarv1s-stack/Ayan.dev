export type CallSummary = {
  topic: string;
  customer_need: string;
  agreement: string;
  follow_up: string;
  highlights: string[];
  sentiment: "positive" | "neutral" | "negative";
  flag: boolean;
  flag_reason: string;
};

export type CallRecord = {
  id: string;
  created_at: string;
  employee: string;
  client_label: string;
  duration_seconds: number;
  transcript: string;
  summary: CallSummary;
  audio_path: string;
  audio_mime_type: string;
  consent_recorded_at: string;
};
