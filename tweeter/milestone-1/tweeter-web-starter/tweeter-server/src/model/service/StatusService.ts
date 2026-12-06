// AI-assisted: see AI-ATTRIBUTION.md
import { StatusDto } from "tweeter-shared";
import { Service } from "./Service";
import { DaoFactory, DynamoDaoFactory, FeedUpdateJob, StatusRecord } from "../dao";
import { AuthorizationService } from "./AuthorizationService";

export class StatusService implements Service {
  private readonly daoFactory: DaoFactory;
  private readonly authService: AuthorizationService;

  constructor(
    daoFactory: DaoFactory = new DynamoDaoFactory(),
    authService?: AuthorizationService
  ) {
    this.daoFactory = daoFactory;
    this.authService = authService ?? new AuthorizationService(this.daoFactory);
  }

  public async loadMoreStoryItems(
    token: string,
    userAlias: string,
    pageSize: number,
    lastItem: StatusDto | null
  ): Promise<[StatusDto[], boolean]> {
    if (!userAlias) {
      throw new Error("[Bad Request] Missing user alias");
    }
    if (!pageSize || pageSize <= 0) {
      throw new Error("[Bad Request] Invalid page size");
    }

    await this.authService.validateToken(token);

    const storyDao = this.daoFactory.getStoryDao();
    const lastTimestamp = lastItem ? lastItem.timestamp : undefined;
    const page = await storyDao.getPageOfStory(
      userAlias,
      pageSize,
      lastTimestamp
    );

    const items = page.values.map((record) => record.statusDto);
    return [items, page.hasMorePages];
  }

  public async loadMoreFeedItems(
    token: string,
    userAlias: string,
    pageSize: number,
    lastItem: StatusDto | null
  ): Promise<[StatusDto[], boolean]> {
    if (!userAlias) {
      throw new Error("[Bad Request] Missing user alias");
    }
    if (!pageSize || pageSize <= 0) {
      throw new Error("[Bad Request] Invalid page size");
    }

    await this.authService.validateToken(token);

    const feedDao = this.daoFactory.getFeedDao();
    const lastTimestamp = lastItem ? lastItem.timestamp : undefined;
    const page = await feedDao.getPageOfFeed(
      userAlias,
      pageSize,
      lastTimestamp
    );

    const items = page.values.map((record) => record.statusDto);
    return [items, page.hasMorePages];
  }

  public async postStatus(
    token: string,
    newStatus: StatusDto
  ): Promise<void> {
    if (!newStatus || !newStatus.post || !newStatus.user) {
      throw new Error("[Bad Request] Missing status to post");
    }

    await this.authService.validateToken(token);

    const storyDao = this.daoFactory.getStoryDao();
    const queueDao = this.daoFactory.getQueueDao();

    const statusRecord: StatusRecord = {
      sender_alias: newStatus.user.alias,
      timestamp: newStatus.timestamp,
      post: newStatus.post,
      statusDto: newStatus,
    };

    // 1. Post to author's story
    await storyDao.putStoryItem(statusRecord);

    // 2. Enqueue async feed fan-out onto PostQueue (< 1s author latency)
    await queueDao.sendPostMessage(statusRecord);
  }

  public async enqueueFeedUpdateJobs(statusRecord: StatusRecord): Promise<void> {
    const followDao = this.daoFactory.getFollowDao();
    const queueDao = this.daoFactory.getQueueDao();

    const PAGE_SIZE = 250;
    const JOB_BATCH_SIZE = 25;
    let lastFollowerHandle: string | undefined = undefined;
    let hasMorePages = true;

    while (hasMorePages) {
      const page = await followDao.getPageOfFollowers(
        statusRecord.sender_alias,
        PAGE_SIZE,
        lastFollowerHandle
      );

      if (page.values.length > 0) {
        const followerAliases = page.values.map((f) => f.follower_handle);
        const jobs: FeedUpdateJob[] = [];

        for (let i = 0; i < followerAliases.length; i += JOB_BATCH_SIZE) {
          jobs.push({
            followerAliases: followerAliases.slice(i, i + JOB_BATCH_SIZE),
            statusRecord,
          });
        }

        await queueDao.sendFeedUpdateJobs(jobs);
        lastFollowerHandle = followerAliases[followerAliases.length - 1];
      }

      hasMorePages = page.hasMorePages;
    }
  }

  public async processFeedUpdateJob(job: FeedUpdateJob): Promise<void> {
    if (!job.followerAliases || job.followerAliases.length === 0) {
      return;
    }

    const feedDao = this.daoFactory.getFeedDao();
    await feedDao.batchPutFeedItems(job.followerAliases, job.statusRecord);
  }
}
