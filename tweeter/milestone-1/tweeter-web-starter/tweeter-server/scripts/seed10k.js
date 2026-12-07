// AI-assisted: see AI-ATTRIBUTION.md
const bcrypt = require("../layer/nodejs/node_modules/bcryptjs");
const { BatchWriteCommand, PutCommand } = require("@aws-sdk/lib-dynamodb");
const { DynamoClient } = require("../dist/model/dao/dynamo/DynamoClient");

const USERS_TABLE = process.env.USERS_TABLE || "users";
const FOLLOWS_TABLE = process.env.FOLLOWS_TABLE || "follows";
const TARGET_ALIAS = "@10kuser";
const TOTAL_FOLLOWERS = 10000;
const BATCH_SIZE = 25;
const IMAGE_URL =
  "https://faculty.cs.byu.edu/~jwilkerson/cs340/tweeter/images/donald_duck.png";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function batchWriteWithRetry(client, tableName, requests) {
  let remaining = requests;
  let attempts = 0;

  while (remaining.length > 0) {
    try {
      const response = await client.send(
        new BatchWriteCommand({
          RequestItems: {
            [tableName]: remaining,
          },
        })
      );

      const unprocessed = response.UnprocessedItems?.[tableName];
      if (!unprocessed || unprocessed.length === 0) {
        return;
      }

      remaining = unprocessed;
      attempts++;
      await sleep(Math.min(100 * Math.pow(2, attempts), 2000));
    } catch (err) {
      if (
        err.name === "ProvisionedThroughputExceededException" &&
        attempts < 12
      ) {
        attempts++;
        await sleep(Math.min(200 * Math.pow(2, attempts), 3000));
      } else {
        throw err;
      }
    }
  }
}

async function seed10k() {
  const client = DynamoClient.getClient();
  const passwordHash = await bcrypt.hash("password", 10);

  console.log(`Creating target user ${TARGET_ALIAS} (password: 'password')...`);
  await client.send(
    new PutCommand({
      TableName: USERS_TABLE,
      Item: {
        alias: TARGET_ALIAS,
        firstName: "TenK",
        lastName: "User",
        passwordHash,
        imageUrl: IMAGE_URL,
        followerCount: TOTAL_FOLLOWERS,
        followeeCount: 0,
      },
    })
  );

  console.log(`Batch writing ${TOTAL_FOLLOWERS} follower users to '${USERS_TABLE}'...`);
  for (let i = 1; i <= TOTAL_FOLLOWERS; i += BATCH_SIZE) {
    const end = Math.min(i + BATCH_SIZE - 1, TOTAL_FOLLOWERS);
    const userRequests = [];

    for (let j = i; j <= end; j++) {
      const padded = String(j).padStart(5, "0");
      userRequests.push({
        PutRequest: {
          Item: {
            alias: `@user_${padded}`,
            firstName: "Test",
            lastName: `User${padded}`,
            passwordHash,
            imageUrl: IMAGE_URL,
            followerCount: 0,
            followeeCount: 1,
          },
        },
      });
    }

    await batchWriteWithRetry(client, USERS_TABLE, userRequests);
    if (end % 1000 === 0 || end === TOTAL_FOLLOWERS) {
      console.log(`  Users seeded: ${end}/${TOTAL_FOLLOWERS}`);
    }
  }

  console.log(`Batch writing ${TOTAL_FOLLOWERS} follow relationships to '${FOLLOWS_TABLE}'...`);
  for (let i = 1; i <= TOTAL_FOLLOWERS; i += BATCH_SIZE) {
    const end = Math.min(i + BATCH_SIZE - 1, TOTAL_FOLLOWERS);
    const followRequests = [];

    for (let j = i; j <= end; j++) {
      const padded = String(j).padStart(5, "0");
      followRequests.push({
        PutRequest: {
          Item: {
            follower_handle: `@user_${padded}`,
            followee_handle: TARGET_ALIAS,
            follower_name: `Test User${padded}`,
            followee_name: "TenK User",
          },
        },
      });
    }

    await batchWriteWithRetry(client, FOLLOWS_TABLE, followRequests);
    if (end % 1000 === 0 || end === TOTAL_FOLLOWERS) {
      console.log(`  Follows seeded: ${end}/${TOTAL_FOLLOWERS}`);
    }
  }

  console.log("10K seeding complete!");
  console.log(`Test account -> alias: ${TARGET_ALIAS}, password: password (10,000 followers)`);
}

seed10k().catch((err) => {
  console.error("10K seed failed:", err);
  process.exit(1);
});
