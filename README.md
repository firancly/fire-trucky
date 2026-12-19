# fire-trucky

slack welcomer bot for my personal channel, made for hack club advent day 4.

when someone joins the channel it says hi to them in the channel, adds them to a user group so they get pinged when i post stuff, and sends them a message only they can see with a button to opt out of the pings if they don't want them.

demo: https://hackclub.slack.com/archives/C0CSZ0DJJ2X
channel: https://hackclub.enterprise.slack.com/archives/C0CSZ0DJJ2X

made with typescript and slack bolt, hosted on hack club nest.

to run it yourself make a .env with SLACK_SIGNING_SECRET, SLACK_BOT_TOKEN, CHANNEL_ID and USERGROUP_ID, then npm install, npm run build, npm start.
