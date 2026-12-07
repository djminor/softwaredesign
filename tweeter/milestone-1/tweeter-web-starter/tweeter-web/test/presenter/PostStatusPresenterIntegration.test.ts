// AI-assisted: see AI-ATTRIBUTION.md
import "isomorphic-fetch";
import { anything, instance, mock, verify, when } from "@typestrong/ts-mockito";
import { AuthToken, Status, User } from "tweeter-shared";
import { LoginService } from "../../src/model.service/LoginService";
import { StatusService } from "../../src/model.service/StatusService";
import { UserService } from "../../src/model.service/UserService";
import {
  PostStatusPresenter,
  PostStatusView,
} from "../../src/presenter/PostStatusPresenter";

jest.setTimeout(30000);

describe("PostStatusPresenter Integration Test (Live Server)", () => {
  const loginService = new LoginService();
  const statusService = new StatusService();
  const userService = new UserService();

  let loggedInUser: User;
  let authToken: AuthToken;

  afterAll(async () => {
    if (authToken) {
      await userService.logout(authToken).catch(() => {});
    }
  });

  test("logs in user, posts status via PostStatusPresenter, verifies toast, and confirms status in story", async () => {
    // 1. Login a user
    [loggedInUser, authToken] = await loginService.login("@allen", "password");
    expect(loggedInUser).toBeDefined();
    expect(loggedInUser.alias).toBe("@allen");
    expect(authToken.token).toBeTruthy();

    // 2. Post a status via PostStatusPresenter with ts-mockito mocked view
    const mockView = mock<PostStatusView>();
    when(mockView.displayInfoMessage(anything(), anything())).thenReturn(
      "posting-toast-id"
    );
    const viewInstance = instance(mockView);
    const presenter = new PostStatusPresenter(viewInstance);

    const postText = `M4B integration test post ${Date.now()}`;
    await presenter.submitPost(postText, loggedInUser, authToken);

    // 3. Verify the "Status posted!" message was displayed to the user
    verify(mockView.displayInfoMessage("Posting status...", 0)).once();
    verify(mockView.displayInfoMessage("Status posted!", 2000)).once();
    verify(mockView.clearPost()).once();
    verify(mockView.deleteMessage("posting-toast-id")).once();
    verify(mockView.displayErrorMessage(anything())).never();

    // 4. Retrieve the user's story from the server and verify all status details
    const [storyItems] = await statusService.loadMoreStoryItems(
      authToken,
      loggedInUser.alias,
      5,
      null
    );

    expect(storyItems.length).toBeGreaterThan(0);
    const newestStatus: Status = storyItems[0];
    expect(newestStatus).toBeInstanceOf(Status);
    expect(newestStatus.post).toBe(postText);
    expect(newestStatus.user.alias).toBe(loggedInUser.alias);
    expect(newestStatus.user.firstName).toBe(loggedInUser.firstName);
    expect(newestStatus.user.lastName).toBe(loggedInUser.lastName);
    expect(newestStatus.user.imageUrl).toBe(loggedInUser.imageUrl);
    expect(newestStatus.timestamp).toBeGreaterThan(0);
  });
});
