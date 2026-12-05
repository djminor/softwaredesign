// AI-assisted: see AI-ATTRIBUTION.md
import {
  SQSClient,
  SendMessageCommand,
  SendMessageBatchCommand,
  SendMessageBatchRequestEntry,
} from "@aws-sdk/client-sqs";
import { FeedUpdateJob, QueueDao } from "../QueueDao";
import { StatusRecord } from "../StoryDao";

export class SqsQueueDao implements QueueDao {
  private static client: SQSClient | null = null;
  private readonly postQueueUrl: string;
  private readonly jobQueueUrl: string;
  private readonly region: string;

  constructor(
    postQueueUrl: string = process.env.POST_QUEUE_URL || "",
    jobQueueUrl: string = process.env.JOB_QUEUE_URL || "",
    region: string = process.env.AWS_REGION || "us-west-2"
  ) {
    this.postQueueUrl = postQueueUrl;
    this.jobQueueUrl = jobQueueUrl;
    this.region = region;
  }

  private getClient(): SQSClient {
    if (!SqsQueueDao.client) {
      SqsQueueDao.client = new SQSClient({ region: this.region });
    }
    return SqsQueueDao.client;
  }

  public async sendPostMessage(statusRecord: StatusRecord): Promise<void> {
    if (!this.postQueueUrl) {
      throw new Error("POST_QUEUE_URL environment variable is not configured");
    }

    const client = this.getClient();
    await client.send(
      new SendMessageCommand({
        QueueUrl: this.postQueueUrl,
        MessageBody: JSON.stringify(statusRecord),
      })
    );
  }

  public async sendFeedUpdateJobs(jobs: FeedUpdateJob[]): Promise<void> {
    if (!jobs || jobs.length === 0) {
      return;
    }
    if (!this.jobQueueUrl) {
      throw new Error("JOB_QUEUE_URL environment variable is not configured");
    }

    const client = this.getClient();
    const SQS_BATCH_SIZE = 10;

    for (let i = 0; i < jobs.length; i += SQS_BATCH_SIZE) {
      const chunk = jobs.slice(i, i + SQS_BATCH_SIZE);
      let entries: SendMessageBatchRequestEntry[] = chunk.map((job, idx) => ({
        Id: `job_${i + idx}`,
        MessageBody: JSON.stringify(job),
      }));

      let attempts = 0;
      while (entries.length > 0 && attempts < 5) {
        const response = await client.send(
          new SendMessageBatchCommand({
            QueueUrl: this.jobQueueUrl,
            Entries: entries,
          })
        );

        const failedIds = new Set(
          (response.Failed ?? []).map((failure) => failure.Id)
        );
        if (failedIds.size === 0) {
          break;
        }

        entries = entries.filter((entry) => failedIds.has(entry.Id));
        attempts++;
        await new Promise((resolve) =>
          setTimeout(resolve, Math.min(100 * Math.pow(2, attempts), 2000))
        );
      }

      if (entries.length > 0 && attempts >= 5) {
        throw new Error(
          `Failed to enqueue ${entries.length} feed update job(s) after retries`
        );
      }
    }
  }
}
