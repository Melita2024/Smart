import { prisma } from './prisma';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

interface PushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

const sendPushNotification = async (messages: PushMessage[]) => {
  const chunks: PushMessage[][] = [];
  for (let i = 0; i < messages.length; i += 100) {
    chunks.push(messages.slice(i, i + 100));
  }
  for (const chunk of chunks) {
    await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(process.env.EXPO_ACCESS_TOKEN && {
          Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}`,
        }),
      },
      body: JSON.stringify(chunk),
    });
  }
};

export const notifyUser = async (
  userId: string,
  title: string,
  body: string,
  type: string,
  data?: Record<string, unknown>
) => {
  await prisma.notification.create({
    data: { userId, title, body, type, data },
  });

  const tokens = await prisma.deviceToken.findMany({ where: { userId } });
  if (!tokens.length) return;

  await sendPushNotification(
    tokens.map((t) => ({ to: t.token, title, body, data }))
  );
};
