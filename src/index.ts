import { App, type BlockAction } from "@slack/bolt";
import type { WebClient } from "@slack/web-api";
import { config } from "dotenv";

config();

const app = new App({
  token: process.env.SLACK_BOT_TOKEN!,
  signingSecret: process.env.SLACK_SIGNING_SECRET!,
});

const USERGROUP_ID = process.env.USERGROUP_ID!;

// usergroups.users.update REPLACES the whole member list,
// so always read the current list first and then write back the changed one.
async function getGroupMembers(client: WebClient): Promise<string[]> {
  const res = await client.usergroups.users.list({ usergroup: USERGROUP_ID });
  return res.users ?? [];
}

async function addToGroup(client: WebClient, userId: string) {
  const members = await getGroupMembers(client);
  if (members.includes(userId)) return;
  await client.usergroups.users.update({
    usergroup: USERGROUP_ID,
    users: [...members, userId].join(","),
  });
}

async function removeFromGroup(client: WebClient, userId: string) {
  const members = await getGroupMembers(client);
  if (!members.includes(userId)) return;
  const remaining = members.filter((id) => id !== userId);
  if (remaining.length === 0) {
    // Slack won't let a user group have zero members
    throw new Error("last_member");
  }
  await client.usergroups.users.update({
    usergroup: USERGROUP_ID,
    users: remaining.join(","),
  });
}

(async () => {
  app.event("member_joined_channel", async ({ event, say, client }) => {
    app.logger.info("join event:", event.channel, event.user);
    if (event.channel !== process.env.CHANNEL_ID) return;

    // Public welcome (the mission requirement)
    await say(
      `As you can see, we've had our eye on you for some time now, <@${event.user}>.`,
    );

    // Feature 1: add them to the user group
    try {
      await addToGroup(client, event.user);
    } catch (err) {
      app.logger.error("Couldn't add user to group:", err);
      return;
    }

    // Feature 2: "Only visible to you" message with an opt-out button
    await client.chat.postEphemeral({
      channel: event.channel,
      user: event.user,
      text: `Welcome <@${event.user}>! You've been added to <!subteam^${USERGROUP_ID}>.`,
      blocks: [
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `:fire_engine: Welcome <@${event.user}>! You've been added to <!subteam^${USERGROUP_ID}>, so you'll get pinged for updates here.`,
          },
        },
        {
          type: "actions",
          elements: [
            {
              type: "button",
              action_id: "opt_out",
              text: { type: "plain_text", text: "Opt out of pings" },
              style: "danger",
              value: "opt_out",
            },
          ],
        },
      ],
    });
  });

  app.action<BlockAction>("opt_out", async ({ ack, body, client, respond }) => {
    await ack();
    const userId = body.user.id;

    try {
      await removeFromGroup(client, userId);
      // Ephemeral messages can't be edited with chat.update, but respond() can replace them
      await respond({
        replace_original: true,
        text: "You've been removed from the ping group. You won't be pinged anymore. :wave:",
      });
    } catch (err) {
      app.logger.error("Couldn't remove user from group:", err);
      await respond({
        replace_original: false,
        text:
          err instanceof Error && err.message === "last_member"
            ? "You're the only member of the group, and Slack doesn't allow an empty group, so I couldn't remove you."
            : "Something went wrong removing you from the group. Try again in a bit!",
      });
    }
  });

  await app.start(process.env.PORT || 3000);

  app.logger.info("Your Slack bot is running!");
})();
