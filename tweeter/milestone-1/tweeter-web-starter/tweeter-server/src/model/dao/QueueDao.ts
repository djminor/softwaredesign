// AI-assisted: see AI-ATTRIBUTION.md
import { StatusRecord } from "./StoryDao";

export interface FeedUpdateJob {
  readonly followerAliases: string[];
  readonly statusRecord: StatusRecord;
}

export interface QueueDao {
  sendPostMessage(statusRecord: StatusRecord): Promise<void>;
  sendFeedUpdateJobs(jobs: FeedUpdateJob[]): Promise<void>;
}
