// AI-assisted: see AI-ATTRIBUTION.md
import { FeedUpdateJob } from "../../model/dao";
import { StatusService } from "../../model/service/StatusService";

interface SqsEvent {
  Records: Array<{
    body: string;
  }>;
}

export const handler = async (event: SqsEvent): Promise<void> => {
  const statusService = new StatusService();

  for (const record of event.Records) {
    const job: FeedUpdateJob = JSON.parse(record.body);
    await statusService.processFeedUpdateJob(job);
  }
};
