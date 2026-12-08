export interface TimelineItem {
  id: string;
  timestamp: string;
  text: string;
  window_title: string;
  process_name: string;
  diff_percent: number;
  word_count: number;
  screenshot_filename: string;
  screenshot_url: string;
  metadata?: Record<string, unknown>;
}

export interface MemoryDayItem {
  date: string;
  count: number;
}

export interface MemoryStatus {
  running: boolean;
  paused: boolean;
  interval_seconds: number;
  total_snapshots?: number;
  total_indexed: number;
  total_captures: number;
  indexed_words?: number;
  total_diff_skips: number;
  total_privacy_skips: number;
  last_capture_time: string | null;
  last_active_app: string | null;
  ocr_available: boolean;
  ocr_backend?: string;
  memory_dir: string;
}
